# packages/vision — Track B (03/11/12)
Sumber verbatim MIT: `adopt/frontend-library-adopt/03-alx-react-bounding-box/src/{hooks/useBoundingBox,hooks/useCanvas,types/index,components/BoundingBox/index}.tsx`,
`12-devjanar-react-typescript-2d-bounding-box/components/common/{InterfaceTypes,Canvas}.tsx`,
`11-dansreis-react-canvas-annotator/src/{components/Board, fabric/{actions,types}}.ts`.
Peta ke `frontend/shared/packages/vision/`:
- `BoundingBox.tsx` — overlay bbox CV medis (P4: tidak menilai orang), canvas 2D mapping koordinat, token 00-MASTER
- `AnnotatorBoard.tsx` — polygon/zoom/drag viewport untuk tablet medis, tanpa FabricJS (canvas native)
Flag: reuse `live_monitor` (OFF = 0 byte di consumer, lazy import).
mesine dipakai medis bila annotator zona dapur dibuka.
