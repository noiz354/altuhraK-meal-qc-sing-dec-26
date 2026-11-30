"""SELECT-only SQL guard (port pola adopt/Text2SQL, MIT Minseok Seo).

Dipakai F07 NL-to-SQL (AT-02 Slice 1). Allowlist tabel+kolom sebagai
parameter; LIMIT efektif <= max_rows ({@default 1000}).
"""
from __future__ import annotations

import sqlglot
from sqlglot import exp

__all__ = ["GuardError", "guard_sql"]

DIALECT = "postgres"

FORBIDDEN_FUNCTIONS: frozenset[str] = frozenset({
    "currval", "current_setting", "dblink", "dblink_exec", "lastval",
    "lo_export", "lo_import", "nextval", "pg_backend_pid",
    "pg_cancel_backend", "pg_ls_dir", "pg_read_binary_file",
    "pg_read_file", "pg_sleep", "pg_sleep_for", "pg_sleep_until",
    "pg_stat_file", "pg_terminate_backend", "query_to_xml",
    "set_config", "setval",
})
FORBIDDEN_FUNCTION_PREFIXES: tuple[str, ...] = (
    "dblink", "lo_", "pg_advisory", "pg_cancel", "pg_file", "pg_logdir",
    "pg_ls", "pg_read", "pg_reload", "pg_rotate", "pg_sleep",
    "pg_stat_reset", "pg_terminate", "pg_try_advisory",
)
_WRITE_NODES = (exp.Alter, exp.DDL, exp.DML, exp.Drop, exp.Set, exp.TruncateTable)
_QUERY_NODES: tuple[type[exp.Expression], ...] = (exp.Select, exp.SetOperation)


class GuardError(RuntimeError):
    def __init__(self, reason: str, detail: str) -> None:
        self.reason = reason
        self.detail = detail
        super().__init__(f"{reason}: {detail}")


def guard_sql(sql: str, known_tables: set[str],
              allowed_columns: dict[str, set[str]] | None = None,
              *, max_rows: int = 1000, require_avg: bool = False) -> str:
    """Validate `sql` read-only; return Postgres SQL with LIMIT applied."""
    expr = _parse_single(sql)
    _reject_non_select_set_op_arms(expr)
    _reject_writes(expr)
    _reject_into_and_locks(expr)
    _reject_forbidden_functions(expr)
    _reject_unknown_tables(expr, known_tables)
    if allowed_columns is not None:
        _reject_unknown_columns(expr, allowed_columns)
    if require_avg:
        _require_avg_and_single_column(expr)
    return _apply_limit(expr, max_rows).sql(dialect=DIALECT)


def _require_avg_and_single_column(expr: exp.Query) -> None:
    """Jawaban harus 1 kolom numerik AVG (definisi agregat AC-2).

    Menolak hasil mentah (`SELECT q4`), SUM (`SUM(q4)`), dan aritmetika
    (`total_persen - q4`) — itu yang membuat selisih != 0 vs waste-aggregation.
    """
    from sqlglot.expressions import Avg
    if expr.find(Avg) is None:
        raise GuardError("not_aggregate",
                         "query harus memakai AVG (agregat), bukan nilai mentah/SUM")
    projections = expr.expressions
    if len(projections) != 1:
        raise GuardError("not_aggregate",
                         f"query harus 1 kolom agregat, dapat {len(projections)}")


def _parse_single(sql: str) -> exp.Query:
    try:
        parsed = sqlglot.parse(sql, read=DIALECT)
    except Exception as exc:
        raise GuardError("parse", f"could not parse SQL: {exc}") from exc
    statements = [s for s in parsed if s is not None and not isinstance(s, exp.Semicolon)]
    if not statements:
        raise GuardError("parse", "no SQL statement found")
    if len(statements) > 1:
        kinds = ", ".join(type(s).__name__ for s in statements)
        raise GuardError("multi_statement",
                         f"expected a single statement, found {len(statements)} ({kinds})")
    expr = statements[0]
    while isinstance(expr, (exp.Subquery, exp.Paren)) and isinstance(expr.this, exp.Expression):
        expr = expr.this
    if isinstance(expr, exp.Command):
        raise GuardError("parse", f"unsupported or unanalysable statement: {expr.name or sql!r}")
    if not isinstance(expr, _QUERY_NODES) or not isinstance(expr, exp.Query):
        raise GuardError("not_select", f"expected a SELECT, found {type(expr).__name__.upper()}")
    return expr  # type: ignore[return-value]


def _reject_non_select_set_op_arms(expr: exp.Query) -> None:
    for node in expr.find_all(exp.SetOperation):
        for side in ("this", "expression"):
            arm = node.args.get(side)
            if arm is None:
                continue
            if isinstance(arm, exp.Subquery):
                arm = arm.this
            if not isinstance(arm, _QUERY_NODES):
                raise GuardError("set_op_non_select",
                                 f"set operation arm is a {type(arm).__name__.upper()}, not a SELECT")


def _reject_writes(expr: exp.Query) -> None:
    for cte in expr.find_all(exp.CTE):
        body = cte.this
        if isinstance(body, exp.Subquery):
            body = body.this
        if not isinstance(body, _QUERY_NODES):
            raise GuardError("write_cte",
                             f"CTE {cte.alias or '<anonymous>'} is a {type(body).__name__.upper()}, not a SELECT")
    for node in expr.find_all(*_WRITE_NODES):
        kind = type(node).__name__.upper()
        if _has_ancestor(node, exp.CTE):
            raise GuardError("write_cte", f"{kind} inside a CTE")
        raise GuardError("not_select", f"{kind} is not allowed in a read-only query")
    for node in expr.find_all(exp.Command):
        raise GuardError("not_select", f"unanalysable command inside the query: {node.name!r}")


def _reject_into_and_locks(expr: exp.Query) -> None:
    if expr.find(exp.Into) is not None:
        raise GuardError("into", "SELECT ... INTO writes a new table")
    if expr.find(exp.Lock) is not None or expr.args.get("locks"):
        raise GuardError("lock", "row locks (FOR UPDATE / FOR SHARE) are not allowed")


def _reject_forbidden_functions(expr: exp.Query) -> None:
    for node in expr.find_all(exp.Func):
        for name in _function_names(node):
            if name in FORBIDDEN_FUNCTIONS or name.startswith(FORBIDDEN_FUNCTION_PREFIXES):
                raise GuardError("forbidden_function", f"function {name}() is not allowed")


def _function_names(node: exp.Func) -> set[str]:
    raw = {str(node.name)} if isinstance(node, exp.Anonymous) else set(node.sql_names()) | {node.key}
    return {n.lower().rsplit(".", 1)[-1] for n in raw if n}


def _reject_unknown_tables(expr: exp.Query, known_tables: set[str]) -> None:
    known = {n.lower() for n in known_tables}
    for table in expr.find_all(exp.Table):
        name = table.name
        if not name:
            continue
        schema, catalog = (table.db or "").lower(), (table.catalog or "").lower()
        if not schema and not catalog and name.lower() in _visible_cte_aliases(table):
            continue
        if catalog or (schema and schema != "public"):
            qualified = ".".join(p for p in (catalog, schema, name) if p)
            raise GuardError("unknown_table", f"unknown table: {qualified}")
        if name.lower() not in known:
            raise GuardError("unknown_table", f"unknown table: {name}")


def _reject_unknown_columns(expr: exp.Query, allowed_columns: dict[str, set[str]]) -> None:
    """Kolom di luar allowlist ditolak. Alias tabel dipetakan ke tabel nyata."""
    allowed = {t.lower(): {c.lower() for c in cols} for t, cols in allowed_columns.items()}
    alias_map: dict[str, str] = {}
    for table in expr.find_all(exp.Table):
        alias = (table.alias or "").lower()
        if alias and table.name:
            alias_map[alias] = table.name.lower()
    referenced = {t.name.lower() for t in expr.find_all(exp.Table) if t.name} - set(alias_map)
    # Tabel yang benar-benar dirujuk (bukan alias CTE) untuk cek unqualified.
    real_tables = set()
    for table in expr.find_all(exp.Table):
        n = table.name.lower() if table.name else ""
        if n and n in allowed:
            real_tables.add(n)
    if not real_tables:
        real_tables = set(allowed)
    for col in expr.find_all(exp.Column):
        cname = (col.name or "").lower()
        if not cname or cname == "*":
            continue
        qualifier = (col.table or "").lower()
        if qualifier:
            real = alias_map.get(qualifier, qualifier)
            if real in allowed and cname not in allowed[real]:
                raise GuardError("unknown_column", f"column not in allowlist: {qualifier}.{cname}")
            # qualifier CTE/subquery: kolomnya hasil SELECT, biarkan DB yang menolak
            continue
        if not any(cname in allowed[t] for t in real_tables):
            raise GuardError("unknown_column", f"column not in allowlist: {cname}")


def _visible_cte_aliases(table: exp.Table) -> set[str]:
    visible: set[str] = set()
    node: exp.Expr | None = table
    while node is not None:
        for candidate in (node, node.args.get("with_"), node.args.get("with")):
            if isinstance(candidate, exp.With):
                visible |= {cte.alias.lower() for cte in candidate.expressions if cte.alias}
        node = node.parent
    return visible


def _apply_limit(expr: exp.Query, max_rows: int) -> exp.Query:
    limit = expr.args.get("limit")
    if isinstance(limit, exp.Limit):
        current = _literal_int(limit.expression)
        if current is not None and 0 <= current <= max_rows:
            return expr
    return expr.limit(max_rows)


def _literal_int(node: exp.Expression | None) -> int | None:
    if not isinstance(node, exp.Literal) or node.is_string:
        return None
    try:
        return int(node.name)
    except ValueError:
        return None


def _has_ancestor(node: exp.Expr, kind: type[exp.Expression]) -> bool:
    parent = node.parent
    while parent is not None:
        if isinstance(parent, kind):
            return True
        parent = parent.parent
    return False
