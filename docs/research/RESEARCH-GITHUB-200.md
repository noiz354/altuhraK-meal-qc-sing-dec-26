# RESEARCH — Repo GitHub Inspiratif untuk Meal QC / MBG-SPPG

Dihasilkan `scripts/scout_github_repos.py` → `scripts/curate_github_repos.py` → `scripts/render_research_md.py`.
**Setiap baris berasal dari respons GitHub Search API yang benar-benar diterima** — tidak ada link dari ingatan.

Total: **180 repo** dari 974 kandidat mentah (15 cluster).

| Metrik | Nilai |
|---|---|
| Repo terpilih | 180 |
| Kandidat mentah | 974 |
| `NO-LICENSE` | 70 |
| `ARCHIVED` | 3 |
| `STALE` (push > 2 tahun) | 0 |
| `P1-KONFLIK` | 0 |

> Kolom **Kebutuhan** merujuk 15 kebutuhan di `docs/research/prompts/PROMPT-RESEARCH-GITHUB-200.md`.
> `reviewed: false` — hanya metadata API yang diverifikasi; isi repo belum dibuka.

## Ringkasan per cluster

| # | Cluster | Repo | Kebutuhan |
|---|---|---|---|
| 1 | Offline-first / sync queue | 13 | 2 — offline-first + sync saat masuk kota |
| 2 | Food safety / HACCP / inspeksi dapur | 10 | 5 — kontrol operasional dapur (APD, timelapse) |
| 3 | Program makan sekolah | 13 | 3 — hitung sisa makanan per ompreng |
| 4 | Vision QC porsi / sisa makanan | 13 | 3 — hitung sisa makanan per ompreng |
| 5 | Pengadaan publik Indonesia | 11 | 10 — pembayaran & pencocokan SPPG-supplier |
| 6 | OCR nota tulis tangan | 13 | 9 — OCR nota tulis tangan pasar basah |
| 7 | Reverse logistics / wadah kembali | 11 | 1 — pelacakan ompreng fisik tanpa QR |
| 8 | Rute & geofence pengiriman | 13 | 1 — pelacakan ompreng fisik tanpa QR |
| 9 | Alert & eskalasi insiden | 11 | 4 — alert insiden + eskalasi |
| 10 | Audit trail tahan ubah | 13 | 12 — audit trail hash chain |
| 11 | PWA perangkat murah | 13 | 2 — offline-first + sync saat masuk kota |
| 12 | Database gizi | 7 | 14 — database gizi bahan lokal |
| 13 | Multi-role / single operator | 13 | 13 — aplikasi lapangan, 1 guru banyak peran |
| 14 | Pipeline vision makanan | 13 | 15 — pipeline vision porsi/kualitas |
| 15 | FastAPI + [OI]-compatible client | 13 | 15 — pipeline vision porsi/kualitas |

## Cluster 1 — Offline-first / sync queue

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [liketrek/TREK](https://github.com/liketrek/TREK) | 15964 | 2026-11-26 | AGPL-3.0 | — | The most complete open-source travel planner: real-time collaboration, bookings, budgets, packi |
| [0xGG/crossnote-app](https://github.com/0xGG/crossnote-app) | 1090 | 2026-11-26 | AGPL-3.0 | — | 📝 Local-first markdown notebook - notes live in your browser or local folders as plain markdown |
| [leonchen83/redis-replicator](https://github.com/leonchen83/redis-replicator) | 997 | 2026-05-07 | Apache-2.0 | — | A tool that can parse, filter, split, and merge RDB files, as well as analyze memory usage offl |
| [awslabs/aws-mobile-appsync-sdk-js](https://github.com/awslabs/aws-mobile-appsync-sdk-js) | 915 | 2026-03-30 | Apache-2.0 | — | JavaScript library files for Offline, Sync, Sigv4. includes support for React Native |
| [OfflineIMAP/offlineimap3](https://github.com/OfflineIMAP/offlineimap3) | 638 | 2026-06-15 | NO-LICENSE | NO-LICENSE | Read/sync your IMAP mailboxes (python3) |
| [sqliteai/sqlite-sync](https://github.com/sqliteai/sqlite-sync) | 616 | 2026-11-26 | Apache-2.0 | — | CRDT-based offline-first sync for SQLite. Syncs automatically with SQLite Cloud, PostgreSQL, an |
| [mrbizarro/Phosphene](https://github.com/mrbizarro/Phosphene) | 493 | 2026-11-26 | MIT | — | Phosphene is a free, open-source Mac app for making AI videos, pictures, speech and songs offli |
| [qlarr-surveys/qlarr](https://github.com/qlarr-surveys/qlarr) | 16 | 2026-11-26 | AGPL-3.0 | — | Monorepo containing frontend: WYSIWYG editor and renderer for offline-first, programmable surve |
| [appwrite-community/offline-journal](https://github.com/appwrite-community/offline-journal) | 13 | 2026-01-19 | NO-LICENSE | NO-LICENSE | Private journal with offline-sync capabilities |
| [JaiAakash21/Offline-First-App](https://github.com/JaiAakash21/Offline-First-App) | 2 | 2026-11-07 | MIT | — | A production-ready offline-first web app with IndexedDB, Service Worker caching, AES-GCM encryp |
| [arif891/nlpwa](https://github.com/arif891/nlpwa) | 1 | 2026-11-24 | MIT | — | A zero-dependency Service Worker framework for native-like PWAs with atomic OTA delta updates a |
| [Powan55/trip_planner](https://github.com/Powan55/trip_planner) | 1 | 2026-11-26 | NO-LICENSE | NO-LICENSE | Offline-first trip planner PWA: itinerary, map, guides, journal and shared expenses. Next.js st |
| [kielgray/NestSync-service-worker.js.](https://github.com/kielgray/NestSync-service-worker.js.) | 1 | 2025-10-20 | MIT | — | service worker for nestsync APP |

## Cluster 2 — Food safety / HACCP / inspeksi dapur

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [MustfainTariq/Kitchen-Safety-Detection-System](https://github.com/MustfainTariq/Kitchen-Safety-Detection-System) | 3 | 2025-02-13 | NO-LICENSE | NO-LICENSE | The Kitchen Safety Detection System uses real-time camera input to detect if a person in a kitc |
| [rajesh5792/SmartVision-A-Deep-Learning-Framework-for-Real-Time-Kitchen-Hygiene-Monitoring](https://github.com/rajesh5792/SmartVision-A-Deep-Learning-Framework-for-Real-Time-Kitchen-Hygiene-Monitoring) | 2 | 2026-04-07 | NO-LICENSE | NO-LICENSE | SmartVision is a real-time safety monitoring system that uses a YOLO-based model to detect PPE  |
| [apetrucci90-rgb/kitchenmetrics-public](https://github.com/apetrucci90-rgb/kitchenmetrics-public) | 1 | 2026-11-15 | NO-LICENSE | NO-LICENSE | KitchenMetrics v1.9.8 — Offline-first food costing, thermal cooking & freezing physics, deep-fa |
| [mh-masum6875/food-hygiene-vision](https://github.com/mh-masum6875/food-hygiene-vision) | 1 | 2026-10-17 | NO-LICENSE | ARCHIVED, NO-LICENSE | Kitchen hygiene and food-safety compliance monitoring with computer vision |
| [AndreasPelczer/iMOPS-Haccp](https://github.com/AndreasPelczer/iMOPS-Haccp) | 1 | 2026-02-12 | NO-LICENSE | NO-LICENSE | iMOPS-Haccp |
| [Chinorab/argus](https://github.com/Chinorab/argus) | 1 | 2026-09-17 | Apache-2.0 | — | The food-safety inspection before the inspector. Multimodal agent: kitchen photos + temperature |
| [gprudhvi2005/AI-Based-Hygiene-Safety-Monitoring-System](https://github.com/gprudhvi2005/AI-Based-Hygiene-Safety-Monitoring-System) | 1 | 2026-06-08 | MIT | — | YOLOv8s-powered kitchen safety monitor — detects PPE compliance, pests, and food freshness acro |
| [thisissuryaprakashg/Glove-Hairnet-Detector](https://github.com/thisissuryaprakashg/Glove-Hairnet-Detector) | 1 | 2025-03-29 | NO-LICENSE | NO-LICENSE | An AI-powered object detection model designed to ensure food safety compliance by detecting glo |
| [vivekdongare81/StreamMyMeal-microservices](https://github.com/vivekdongare81/StreamMyMeal-microservices) | 1 | 2025-08-28 | NO-LICENSE | NO-LICENSE | 👨‍🍳 🎥 🍲 A scalable, event-driven food delivery and live streaming platform. We lets restaurants |
| [patseluk-lang/haccp-ai-agent](https://github.com/patseluk-lang/haccp-ai-agent) | 0 | 2026-11-27 | NO-LICENSE | NO-LICENSE | AI agent for HACCP regulations: RAG with Gemini embeddings, tool-calling agent, MCP server |

## Cluster 3 — Program makan sekolah

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [opensandiego/mealscount-backend](https://github.com/opensandiego/mealscount-backend) | 14 | 2025-09-26 | MIT | — | Optimizing a free-meal reimbursement program for K-12 schools |
| [devkimchi/battle-school-lunch-workshop](https://github.com/devkimchi/battle-school-lunch-workshop) | 11 | 2026-08-09 | MIT | — | 급식배틀: GitHub Copilot 활용 초중고 급식 메뉴 조회 및 분석 앱 개발 워크숍 |
| [evanhsu/MMM-TitanSchoolMealMenu](https://github.com/evanhsu/MMM-TitanSchoolMealMenu) | 9 | 2026-04-12 | NO-LICENSE | NO-LICENSE | A module for the MagicMirror framework that retrieves a school meal menu from the LinqConnect A |
| [yiyb0603/SchoolMeals_TS](https://github.com/yiyb0603/SchoolMeals_TS) | 5 | 2025-03-08 | NO-LICENSE | NO-LICENSE | 전국 초/중/고등학교 급식 안내 서비스 with TypeScript React |
| [techkwon/neis-school-cli](https://github.com/techkwon/neis-school-cli) | 2 | 2026-03-15 | MIT | — | AI-friendly CLI for Korean school search, meals, and timetables via the NEIS OpenAPI, with Code |
| [Larpathon-Capitol/lunchloop](https://github.com/Larpathon-Capitol/lunchloop) | 2 | 2026-10-18 | MIT | — | Predicts how many servings a school cafeteria should cook, plus a daily student vote game. Hack |
| [mihozip/gas-school-lunch-management-system](https://github.com/mihozip/gas-school-lunch-management-system) | 1 | 2026-07-19 | MIT | — | Google Apps Script school lunch meal suspension, meal statistics, subsidy allocation, reconcili |
| [maithilimukherjee/midday-meal-dashboard](https://github.com/maithilimukherjee/midday-meal-dashboard) | 0 | 2025-08-28 | NO-LICENSE | NO-LICENSE | this repo analyzes midday meal coverage using a sample dataset. it calculates percentages and v |
| [sarumont/mealviewer-hacs](https://github.com/sarumont/mealviewer-hacs) | 0 | 2026-10-25 | GPL-3.0 | — | HACS Plug-In for fetching school lunch menus from Mealviewer |
| [CJ-kim-0920/Midday-meal-Statistic](https://github.com/CJ-kim-0920/Midday-meal-Statistic) | 0 | 2026-09-25 | NO-LICENSE | NO-LICENSE | IDI uganda midday meal monitoring |
| [janaprasenjit241993-lgtm/midday-meal-attendance](https://github.com/janaprasenjit241993-lgtm/midday-meal-attendance) | 0 | 2026-03-12 | NO-LICENSE | NO-LICENSE | Mid Day Meal Attendance Tool |
| [kraroed/lovelace-shelley-sd60-lunch-card](https://github.com/kraroed/lovelace-shelley-sd60-lunch-card) | 0 | 2026-10-29 | MIT | — | A custom Home Assistant Lovelace card for Shelley School District 60 lunch menus. |
| [Samarth24558/meddaymeals](https://github.com/Samarth24558/meddaymeals) | 0 | 2025-03-30 | NO-LICENSE | NO-LICENSE | Full stack midday meals project |

## Cluster 4 — Vision QC porsi / sisa makanan

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [BiDAlab/AI4Food-NutritionDB](https://github.com/BiDAlab/AI4Food-NutritionDB) | 50 | 2025-06-19 | NO-LICENSE | NO-LICENSE | This GitHub repository contains instructions for downloading and utilizing the AI4Food-Nutritio |
| [VrajVyas11/AI_Calories_Tracker](https://github.com/VrajVyas11/AI_Calories_Tracker) | 16 | 2025-11-28 | NO-LICENSE | NO-LICENSE | AI Calories Tracker lets you snap meals, auto-detect foods via Clarifai, fetch nutrition from U |
| [IS2AI/Multitask-Food-Portion-Estimation](https://github.com/IS2AI/Multitask-Food-Portion-Estimation) | 10 | 2025-11-03 | AGPL-3.0 | — | A Multitask Deep Learning Model for Food Scene Recognition and Portion Estimation - the Food Po |
| [jessicamonal50-rgb/zeroplate](https://github.com/jessicamonal50-rgb/zeroplate) | 10 | 2026-08-03 | NO-LICENSE | NO-LICENSE | ZeroPlate is an AI-powered platform for real-time surplus food redistribution. It uses AI-based |
| [joaopferreira19/Food-Waste-Detection-using-YOLOv11](https://github.com/joaopferreira19/Food-Waste-Detection-using-YOLOv11) | 6 | 2025-09-23 | NO-LICENSE | NO-LICENSE | A YOLOv11 project to detect food waste in food plates. |
| [saratbanik/Food-Recognition-and-Calorie-Estimation](https://github.com/saratbanik/Food-Recognition-and-Calorie-Estimation) | 5 | 2026-11-01 | NO-LICENSE | NO-LICENSE | Deep learning-based food image classification using MobileNetV2 and the Food-101 dataset. Featu |
| [blan8k/PlateMate](https://github.com/blan8k/PlateMate) | 3 | 2026-08-27 | NO-LICENSE | NO-LICENSE | AI-Powered nutrition tracking app enabling users to capture/upload meal pictures, identify food |
| [Priyanshu-Rana7/Intelligent-Food-Waste-Optimizer](https://github.com/Priyanshu-Rana7/Intelligent-Food-Waste-Optimizer) | 3 | 2026-05-11 | NO-LICENSE | NO-LICENSE | Intelligent Food Waste Optimizer: An AI platform reducing retail waste using Prophet for demand |
| [momin-hossain/meal-platerz-client](https://github.com/momin-hossain/meal-platerz-client) | 2 | 2025-09-20 | NO-LICENSE | NO-LICENSE | MealPlaterz is a community-driven platform that reduces food waste by connecting people. |
| [sakharesudesh7/Food-Waste-Management-System](https://github.com/sakharesudesh7/Food-Waste-Management-System) | 2 | 2026-07-30 | NO-LICENSE | NO-LICENSE | AI-based web application for food spoilage detection, waste prediction, and surplus food donati |
| [joaopferreira19/Food-Waste-Detection-using-YOLOv11-Flutter](https://github.com/joaopferreira19/Food-Waste-Detection-using-YOLOv11-Flutter) | 1 | 2025-10-23 | NO-LICENSE | NO-LICENSE | A YOLOv11 + Flutter project to detect food waste in food plates. |
| [butterbuster4/Food-Waste-Detection-and-Prevention](https://github.com/butterbuster4/Food-Waste-Detection-and-Prevention) | 1 | 2026-06-19 | NO-LICENSE | NO-LICENSE | 🍽️ Smart food waste management H5 backend (Spring Boot + MyBatis + MySQL) with IAM auth, file s |
| [DanielKry/AI-Sustainable-FoodWaste-Reduction](https://github.com/DanielKry/AI-Sustainable-FoodWaste-Reduction) | 1 | 2025-01-14 | NO-LICENSE | NO-LICENSE | This repository contains an MSc dissertation exploring AI-driven expiration date detection usin |

## Cluster 5 — Pengadaan publik Indonesia

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [FB208/OpenBidKit_Yibiao](https://github.com/FB208/OpenBidKit_Yibiao) | 3399 | 2026-11-25 | AGPL-3.0 | — | 开箱即用的AI标书编写工具，标书AI生成工具，投标工具箱、知识库、标书查重、废标项检查，完全开源免费，欢迎使用 |
| [guangshu100/BidMaster-Pro](https://github.com/guangshu100/BidMaster-Pro) | 483 | 2026-09-03 | AGPL-3.0 | — | 全流程 智能招投标 Agent：标书生成 · 招投标解读 · 标书检查 · 标书文档ai排版 · 商机发现 一键完成。 21 项合规检查 · 多模型切换 · RAG 知识库 · OCR 抽取 |
| [openprocurement/openprocurement.api](https://github.com/openprocurement/openprocurement.api) | 117 | 2025-06-14 | Apache-2.0 | — | API interface to OpenProcurement database |
| [HunterLzap/rag-tender](https://github.com/HunterLzap/rag-tender) | 96 | 2026-10-22 | MIT | — | 面向招投标场景的本地化 RAG 标书解析、资质匹配与红线提醒助手 |
| [zeronezer/bidcraft](https://github.com/zeronezer/bidcraft) | 93 | 2026-10-09 | Apache-2.0 | — | 标书匠 BidCraft · 对话式标书编制系统：AI 智能编制技术标，支持招标文件解析、标段选择、标书编写、知识库提炼与学习对话式改稿。LLM-Wiki 路线，基于LangGraph实现。 |
| [matongAI-lab/tender-review-kit](https://github.com/matongAI-lab/tender-review-kit) | 54 | 2026-09-30 | MIT | — | 投标审核工具包，用关键词、规则和自动化检查辅助识别投标风险。 |
| [AmirLayegh/procurement-ai-assistant](https://github.com/AmirLayegh/procurement-ai-assistant) | 37 | 2026-01-26 | MIT | — | 🏆 AI Procurement Assistant - Google Cloud Sweden Hackathon Winner. Natural language search for  |
| [kojimalucas43-lgtm/lpsesi-vite04](https://github.com/kojimalucas43-lgtm/lpsesi-vite04) | 12 | 2026-05-18 | NO-LICENSE | NO-LICENSE | By kojima |
| [NikEvt/E-Katalog-Parser](https://github.com/NikEvt/E-Katalog-Parser) | 4 | 2025-11-05 | NO-LICENSE | NO-LICENSE | Парсер товаров и их характеристик для сайта E-Katalog. |
| [ramichaa/LPSE-Downloader](https://github.com/ramichaa/LPSE-Downloader) | 2 | 2026-11-03 | NO-LICENSE | NO-LICENSE | Aplikasi Sederhana untuk mengunduh data data di website LPSE versi GUI |
| [rahmanaputra-cloud/E-KATALOG](https://github.com/rahmanaputra-cloud/E-KATALOG) | 1 | 2026-05-17 | NO-LICENSE | NO-LICENSE | daftar isi katalog |

## Cluster 6 — OCR nota tulis tangan

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) | 93343 | 2026-09-16 | Apache-2.0 | — | Turn any PDF or image document into structured data for your AI. A powerful, lightweight OCR to |
| [mayaramyadav/laravel-ocr](https://github.com/mayaramyadav/laravel-ocr) | 195 | 2026-09-10 | NO-LICENSE | NO-LICENSE | Laravel OCR & Document Data Extractor – A powerful OCR and document parsing engine for Laravel. |
| [jiangnanboy/JiaJiaOCR](https://github.com/jiangnanboy/JiaJiaOCR) | 122 | 2026-10-18 | Apache-2.0 | — | Building on the existing general text recognition capabilities, new features such as handwritte |
| [Keyvanhardani/german-ocr](https://github.com/Keyvanhardani/german-ocr) | 117 | 2026-05-06 | Apache-2.0 | — | German-OCR is specifically trained to extract text from German documents including invoices, re |
| [LPBeaulieu/Handwriting-OCR-ScriptReader](https://github.com/LPBeaulieu/Handwriting-OCR-ScriptReader) | 102 | 2026-07-30 | AGPL-3.0 | — | ScriptReader allows you to perform Optical Character Recognition (OCR) on your handwritten note |
| [knotsberryofficial-hash/n8n-node-billflux-invoice-receipt-ocr](https://github.com/knotsberryofficial-hash/n8n-node-billflux-invoice-receipt-ocr) | 81 | 2026-03-23 | MIT | — |  |
| [MatKollar/Invoice_OCR_app](https://github.com/MatKollar/Invoice_OCR_app) | 59 | 2025-03-10 | MIT | — | Web application for recognizing and managing data from Slovak invoices. |
| [chiupam/invoiceOCR](https://github.com/chiupam/invoiceOCR) | 57 | 2026-11-10 | Apache-2.0 | — | 基于腾讯云OCR API的发票识别与管理系统，支持自动识别发票数据、图像处理、项目分类和数据导出功能。 |
| [AHR-OCR2024/Arabic-Handwriting-Recognition](https://github.com/AHR-OCR2024/Arabic-Handwriting-Recognition) | 46 | 2025-05-14 | NO-LICENSE | ARCHIVED, NO-LICENSE | An E2E solution for Arabic Handwritten Text OCR, with an application to extract text, enhance c |
| [AndrewDongminYoo/flutter_receipt_scanner](https://github.com/AndrewDongminYoo/flutter_receipt_scanner) | 3 | 2026-11-27 | BSD-3-Clause | — | On-device receipt image acquisition, crop, orientation normalization, JPEG compression, EXIF ex |
| [Ethos6/free-ocr-api](https://github.com/Ethos6/free-ocr-api) | 2 | 2026-11-01 | MIT | — | Free self-hosted OCR & document data extraction API. Turn PDFs, scans, invoices, receipts & ban |
| [lijiannan1241/ReceiptForge](https://github.com/lijiannan1241/ReceiptForge) | 1 | 2026-10-17 | Apache-2.0 | — | ReceiptForge turns folders of receipt photos, PDFs, and scans into structured spreadsheets — en |
| [K10124/japan-ocr-mini-benchmark-public](https://github.com/K10124/japan-ocr-mini-benchmark-public) | 1 | 2026-06-30 | NO-LICENSE | NO-LICENSE | Synthetic Japanese receipt OCR/VLM mini benchmark |

## Cluster 7 — Reverse logistics / wadah kembali

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [tooladda-online/fd-calculator](https://github.com/tooladda-online/fd-calculator) | 26 | 2026-09-22 | NO-LICENSE | NO-LICENSE | FD Calculator — Calculate maturity amount, total interest, effective annual yield, post-tax ret |
| [shyampandey1104/frappe-ecommerce-returns-reverse-logistics](https://github.com/shyampandey1104/frappe-ecommerce-returns-reverse-logistics) | 1 | 2026-11-24 | NO-LICENSE | NO-LICENSE | E-Commerce Return Merchandise Authorization (RMA), RTO Analytics & Warehouse QC Grading for Fra |
| [virbahu/reverse-logistics-optimizer](https://github.com/virbahu/reverse-logistics-optimizer) | 1 | 2026-03-20 | MIT | — | Reverse logistics network optimizer for returns and recycling flows |
| [virbahu/reverse-logistics-network](https://github.com/virbahu/reverse-logistics-network) | 1 | 2026-03-12 | NO-LICENSE | NO-LICENSE | Reverse logistics network design returns |
| [ishandutta2007/Awesome-Reverse-Logistics-Platform](https://github.com/ishandutta2007/Awesome-Reverse-Logistics-Platform) | 1 | 2026-09-10 | MIT | — | Top Reverse Logistics Platform (Opensource) 🌟 Star if you like it! 🌟 |
| [SK-SCMLab/Prompt-library-for-AI-to-visualise-Advanced-Reverse-Logistics-Process-using-ReAct-prompt-technique](https://github.com/SK-SCMLab/Prompt-library-for-AI-to-visualise-Advanced-Reverse-Logistics-Process-using-ReAct-prompt-technique) | 1 | 2025-07-02 | NO-LICENSE | NO-LICENSE | This repository provides a step-by-step visual understanding of reverse logistics process using |
| [ishandutta2007/Awesome-Direct-To-Consumer-Returns-Optimization-Stacks](https://github.com/ishandutta2007/Awesome-Direct-To-Consumer-Returns-Optimization-Stacks) | 1 | 2026-10-14 | MIT | — | Top Direct To Consumer Returns Optimization Stacks (Opensource)  Star if you like it! |
| [sheikhminds/reverse-engineering](https://github.com/sheikhminds/reverse-engineering) | 1 | 2026-11-09 | MIT | — | Reverse engineering things it has no source code or documentation for: work out how something w |
| [maclovermaddy/scrap-karo-cash](https://github.com/maclovermaddy/scrap-karo-cash) | 1 | 2026-09-26 | NO-LICENSE | NO-LICENSE | Enterprise B2C, B2B & B2G scrap trading platform and native Android reverse-logistics engine. |
| [kazimalizaidi/reverse-logistics-optimizer](https://github.com/kazimalizaidi/reverse-logistics-optimizer) | 0 | 2026-11-16 | NO-LICENSE | NO-LICENSE | Reverse logistics optimizer: Predicts product return likelihood via calibrated classification e |
| [api-evangelist/dispatch-goods](https://github.com/api-evangelist/dispatch-goods) | 0 | 2026-10-29 | NO-LICENSE | NO-LICENSE | Dispatch Goods — independent third-party profile of a public API surface, by API Evangelist. Di |

## Cluster 8 — Rute & geofence pengiriman

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [samirsaci/picking-route](https://github.com/samirsaci/picking-route) | 159 | 2026-09-23 | MIT | — | Improve Warehouse Productivity using Order Batching |
| [iceshane19/delivery-job-ox-lib](https://github.com/iceshane19/delivery-job-ox-lib) | 153 | 2026-11-27 | NO-LICENSE | NO-LICENSE | Delivery Job OX Lib: Build Immersive Delivery Routes, Mod Your Way |
| [ntop/ipt_geofence](https://github.com/ntop/ipt_geofence) | 145 | 2026-11-09 | AGPL-3.0 | — | Geographical host protection for Linux/FreeBSD |
| [googlemaps/js-route-optimization-app](https://github.com/googlemaps/js-route-optimization-app) | 138 | 2026-11-15 | NO-LICENSE | NO-LICENSE | Solve vehicle routing problems with Google Maps Platform Route Optimization |
| [kibotu/geofencer](https://github.com/kibotu/geofencer) | 138 | 2026-03-12 | MIT | — | Location tracking & geofencing the easy way. Supports background, killed app, rebooted device d |
| [endmr11/routing_app](https://github.com/endmr11/routing_app) | 117 | 2025-05-17 | NO-LICENSE | NO-LICENSE | This project provides comprehensive solutions for vehicle routing, delivery scheduling, and opt |
| [samirsaci/last-mile](https://github.com/samirsaci/last-mile) | 37 | 2026-09-23 | NO-LICENSE | NO-LICENSE | Optimize E-Commerce Last-Mile Delivery with Python |
| [aws-samples/delivery-routes-optimization-for-logistics](https://github.com/aws-samples/delivery-routes-optimization-for-logistics) | 34 | 2026-10-31 | MIT-0 | — | Optimize Delivery Route and Order Dispatching |
| [Gui-FernandesBR/Last-Mile-Routing-Analyzer](https://github.com/Gui-FernandesBR/Last-Mile-Routing-Analyzer) | 11 | 2025-01-07 | MPL-2.0 | — | lmr-analyzer: A powerful toolkit to analyze the interaction between last mile operations and th |
| [Astronomax/vrptw-powerful-route-minimization-heuristic](https://github.com/Astronomax/vrptw-powerful-route-minimization-heuristic) | 7 | 2026-10-01 | MIT | — | Implementation of "A powerful route minimization heuristic for the vehicle routing problem with |
| [dodo5037/dubai-route-optimiser](https://github.com/dodo5037/dubai-route-optimiser) | 1 | 2026-11-13 | NO-LICENSE | NO-LICENSE | Last-mile vehicle routing for Dubai (capacity + delivery windows) with Google OR-Tools vs dispa |
| [ptv-logistics/clients-route-optimization-api-v2](https://github.com/ptv-logistics/clients-route-optimization-api-v2) | 1 | 2026-11-23 | Apache-2.0 | — | Clients for the route optimization optiflow api |
| [APPNEURAL-ERPs/food-delivery-erp](https://github.com/APPNEURAL-ERPs/food-delivery-erp) | 0 | 2026-05-23 | NO-LICENSE | NO-LICENSE | Food Delivery ERP for managing orders, drivers, restaurants, tracking, and food delivery operat |

## Cluster 9 — Alert & eskalasi insiden

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [TwiN/gatus](https://github.com/TwiN/gatus) | 12918 | 2026-11-23 | Apache-2.0 | — | Automated developer-oriented status page with alerting and incident support |
| [openstatusHQ/openstatus](https://github.com/openstatusHQ/openstatus) | 9285 | 2026-11-26 | AGPL-3.0 | — | Open-source status page, incident response and uptime monitoring |
| [samber/awesome-prometheus-alerts](https://github.com/samber/awesome-prometheus-alerts) | 8273 | 2026-11-14 | NO-LICENSE | NO-LICENSE | 🚨 Collection of Prometheus alerting rules |
| [Ignitetechnologies/Privilege-Escalation](https://github.com/Ignitetechnologies/Privilege-Escalation) | 3657 | 2026-03-14 | NO-LICENSE | NO-LICENSE | This cheasheet is aimed at the CTF Players and Beginners to help them understand the fundamenta |
| [target/goalert](https://github.com/target/goalert) | 2888 | 2026-11-25 | Apache-2.0 | — | Open source on-call scheduling, automated escalations, and notifications so you never miss a cr |
| [VersusControl/versus-incident](https://github.com/VersusControl/versus-incident) | 967 | 2026-11-26 | MIT | — | The self-hosted AI SRE agent. You don't have to monitor your systems alone. Versus Incident wil |
| [incidentfox/incidentfox](https://github.com/incidentfox/incidentfox) | 651 | 2026-03-03 | NO-LICENSE | ARCHIVED, NO-LICENSE | AI-powered SRE platform for automated incident investigation |
| [roxy-wi/IncidentRelay](https://github.com/roxy-wi/IncidentRelay) | 232 | 2026-11-26 | NO-LICENSE | NO-LICENSE | Open-source self-hosted on-call scheduling, alert routing, escalation, and incident response pl |
| [R44VC0RP/hark](https://github.com/R44VC0RP/hark) | 214 | 2026-11-20 | NO-LICENSE | NO-LICENSE | iPhone notifications, approvals, Live Activities, on-call paging and signed-in mini apps for de |
| [FluidifyAI/Regen](https://github.com/FluidifyAI/Regen) | 95 | 2026-11-09 | NO-LICENSE | NO-LICENSE | Open-source oncall management Alerts, Incidents, AI post-mortems. Self-hosted alternative to Pa |
| [riveerxd/nightbell](https://github.com/riveerxd/nightbell) | 76 | 2026-11-16 | Apache-2.0 | — | Android uptime monitoring with no server and no account. Checks run on your phone; an outage ar |

## Cluster 10 — Audit trail tahan ubah

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [codenotary/immudb](https://github.com/codenotary/immudb) | 9054 | 2026-11-20 | NO-LICENSE | NO-LICENSE | immudb - immutable database based on zero trust, SQL/Key-Value/Document model, tamperproof, dat |
| [collectiveidea/audited](https://github.com/collectiveidea/audited) | 3494 | 2025-11-18 | MIT | — | Audited (formerly acts_as_audited) is an ORM extension that logs all changes to your Rails mode |
| [MetapriseAI/OrgKernel](https://github.com/MetapriseAI/OrgKernel) | 2670 | 2026-07-06 | Apache-2.0 | — | Open-source trust layer for AI agents — cryptographic agent identity (Ed25519), instance-scoped |
| [thepirat000/Audit.NET](https://github.com/thepirat000/Audit.NET) | 2666 | 2026-09-16 | MIT | — | An extensible framework to audit executing operations in .NET |
| [pgaudit/pgaudit](https://github.com/pgaudit/pgaudit) | 1734 | 2026-11-17 | NO-LICENSE | NO-LICENSE | PostgreSQL Audit Extension |
| [mnemox-ai/tradememory-protocol](https://github.com/mnemox-ai/tradememory-protocol) | 1453 | 2026-11-24 | MIT | — | Decision audit trail + persistent memory for AI trading agents. Outcome-weighted recall, tamper |
| [zandy700/supply-chain-shock-map](https://github.com/zandy700/supply-chain-shock-map) | 520 | 2026-11-27 | MIT | — | Predicts how news-driven supply-chain shocks ripple across S&P 500 stocks, with an event-study  |
| [jagmarques/asqav-sdk](https://github.com/jagmarques/asqav-sdk) | 514 | 2026-11-26 | NO-LICENSE | NO-LICENSE | Python and TypeScript SDKs for verifiable evidence of AI agent actions. Signed receipts, policy |
| [DamienHarper/auditor-bundle](https://github.com/DamienHarper/auditor-bundle) | 478 | 2026-11-26 | MIT | — | The missing audit log library |
| [Noisyxl/brier](https://github.com/Noisyxl/brier) | 110 | 2026-09-20 | MIT | — | Anyone can predict the future. Almost nobody keeps the receipt. A hash-chained prediction ledge |
| [bkuan001/halo-record](https://github.com/bkuan001/halo-record) | 86 | 2026-11-01 | Apache-2.0 | — | Tamper-evident audit trails for AI agents: hash-chained Runtime Records, dependency-free, verif |
| [RomaLytar/yammi-audit-log](https://github.com/RomaLytar/yammi-audit-log) | 69 | 2026-06-30 | MIT | — | Laravel audit log & change history with real actor attribution (user / job / command / schedule |
| [antgroup/AntChainTrustSDK](https://github.com/antgroup/AntChainTrustSDK) | 62 | 2026-10-26 | Apache-2.0 | — | A lightweight trusted on-chain SDK for embedded IoT devices, enabling tamper-evident, device-at |

## Cluster 11 — PWA perangkat murah

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [hemanth/awesome-pwa](https://github.com/hemanth/awesome-pwa) | 4952 | 2026-11-26 | NO-LICENSE | NO-LICENSE | A curated list of Progressive Web Apps, resources, tools and articles |
| [pwa-builder/PWABuilder](https://github.com/pwa-builder/PWABuilder) | 3851 | 2026-11-26 | NO-LICENSE | NO-LICENSE | The simplest way to create progressive web apps across platforms and devices.  Start here. This |
| [filips123/PWAsForFirefox](https://github.com/filips123/PWAsForFirefox) | 3165 | 2026-11-24 | MPL-2.0 | — | A tool to install, manage and use Progressive Web Apps (PWAs) in Mozilla Firefox |
| [elegantapp/pwa-asset-generator](https://github.com/elegantapp/pwa-asset-generator) | 3042 | 2026-10-12 | MIT | — | Automates PWA asset generation and image declaration. Automatically generates icon and splash s |
| [jxlarrea/kiosk-satellite](https://github.com/jxlarrea/kiosk-satellite) | 3007 | 2026-11-27 | NO-LICENSE | NO-LICENSE | Turn any Android device into a beautiful, dedicated Home Assistant kiosk. Purpose-built for Hom |
| [RushB-fr/freekiosk](https://github.com/RushB-fr/freekiosk) | 767 | 2026-11-26 | MIT | — | FreeKiosk - Open-Source Android Kiosk Mode & Tablet Lockdown App for Digital Signage, Dashboard |
| [knoop7/Ava-Pro](https://github.com/knoop7/Ava-Pro) | 607 | 2026-10-12 | NO-LICENSE | NO-LICENSE | Ava turns any Android 5+ device into a voice-first Home Assistant kiosk. Native C++ under the h |
| [nktnet1/webview-kiosk](https://github.com/nktnet1/webview-kiosk) | 321 | 2026-11-27 | AGPL-3.0 | — | Turn your Android device into a locked-down web page in fullscreen mode. |
| [jwlerch78/dashie-android-app](https://github.com/jwlerch78/dashie-android-app) | 184 | 2026-08-28 | AGPL-3.0 | — | Dashie for Android — the family dashboard and Home Assistant kiosk app. AGPL-3.0. |
| [jxlarrea/lineageos-echo-kiosk-satellite](https://github.com/jxlarrea/lineageos-echo-kiosk-satellite) | 171 | 2026-11-27 | NO-LICENSE | NO-LICENSE | LineageOS 18.1 (Android 11) images for Amazon Echo devices, tuned to run the full Kiosk Satelli |
| [screenlite/android-web-kiosk](https://github.com/screenlite/android-web-kiosk) | 110 | 2025-09-23 | MIT | — |  |
| [osamaalek/Kiosk-Launcher](https://github.com/osamaalek/Kiosk-Launcher) | 105 | 2025-12-07 | NO-LICENSE | NO-LICENSE | Kiosk Launcher for android devices |
| [23x2/generative-flow-field](https://github.com/23x2/generative-flow-field) | 11 | 2025-09-12 | MIT | — | A calm, performant, workerized WebGL2 flow-field background. |

## Cluster 12 — Database gizi

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [Sanotsu/china-food-composition-data](https://github.com/Sanotsu/china-food-composition-data) | 409 | 2026-09-08 | NO-LICENSE | NO-LICENSE | 《中国食物成分表标准版(第6版)》中“能量和食物一般营养成分”部分的表格截图，以及转换为特定格式的json文件。 |
| [deadletterq/mcp-opennutrition](https://github.com/deadletterq/mcp-opennutrition) | 216 | 2026-11-02 | MIT | — | MCP server providing access to the comprehensive OpenNutrition food database with 300,000+ food |
| [brandonp2412/FitBook](https://github.com/brandonp2412/FitBook) | 185 | 2026-11-27 | MIT | — | Offline-first calorie and nutrition tracker with barcode scanning, food search, macro tracking, |
| [jrhizor/awesome-nutrition-tracking](https://github.com/jrhizor/awesome-nutrition-tracking) | 155 | 2026-11-25 | CC0-1.0 | — | List of awesome nutrition tracking software. |
| [Preethamn15/Smart-AI-Gym-Trainer-With-RealTime-Exercise-Tracking-and-Nutrition-Assistant](https://github.com/Preethamn15/Smart-AI-Gym-Trainer-With-RealTime-Exercise-Tracking-and-Nutrition-Assistant) | 17 | 2025-08-21 | NO-LICENSE | NO-LICENSE | AI Gym Trainer / Real-Time Exercise Tracking & Posture Feedback  / YOLO-based Food Composition  |
| [ifct2017/ifct2017.github.io](https://github.com/ifct2017/ifct2017.github.io) | 12 | 2025-05-25 | AGPL-3.0 | — | Website for Indian Food Composition tables (IFCT 2017), which provides nutritional values for 5 |
| [albertzhzhou-droid/DataHookClaws](https://github.com/albertzhzhou-droid/DataHookClaws) | 7 | 2026-09-02 | MIT | — | Local-first Flutter app for official nutrition data import, provenance-first SQLite search, and |

## Cluster 13 — Multi-role / single operator

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [goauthentik/authentik](https://github.com/goauthentik/authentik) | 26479 | 2026-11-27 | NO-LICENSE | NO-LICENSE | The authentication glue you need. |
| [apache/casbin](https://github.com/apache/casbin) | 20514 | 2026-11-25 | Apache-2.0 | — | Apache Casbin: an authorization library that supports access control models like ACL, RBAC, ABA |
| [epicmaxco/vuestic-admin](https://github.com/epicmaxco/vuestic-admin) | 10953 | 2026-02-26 | MIT | — | Vuestic Admin is an open-source, ready-to-use admin template suite designed for rapid developme |
| [mickasmt/next-saas-stripe-starter](https://github.com/mickasmt/next-saas-stripe-starter) | 3018 | 2026-09-28 | MIT | — | Open-source SaaS Starter with User Roles, Organizations & Admin Panel. Built using Next.js 16,  |
| [onury/accesscontrol](https://github.com/onury/accesscontrol) | 2328 | 2026-11-15 | MIT | — | Role and Attribute based Access Control for Node.js |
| [mikespook/gorbac](https://github.com/mikespook/gorbac) | 1675 | 2026-07-21 | MIT | — | goRBAC provides a lightweight role-based access control (RBAC) implementation in Golang. |
| [nestjsx/nest-access-control](https://github.com/nestjsx/nest-access-control) | 1160 | 2026-11-22 | MIT | — | Role and Attribute based Access Control for Nestjs 🔐 |
| [jeremykenedy/laravel-roles](https://github.com/jeremykenedy/laravel-roles) | 1048 | 2026-11-17 | MIT | — | Role-Based Access Control (RBAC) for Laravel. Roles, permissions and role levels. Supports Lara |
| [seeden/rbac](https://github.com/seeden/rbac) | 1005 | 2026-03-28 | MIT | — | Hierarchical Role Based Access Control for NodeJS |
| [AlexKhymenko/ngx-permissions](https://github.com/AlexKhymenko/ngx-permissions) | 946 | 2025-12-30 | MIT | — | Permission and roles based access control for your angular(angular 2,4,5,6,7,9+) applications(A |
| [huge-dream/django-vue3-admin](https://github.com/huge-dream/django-vue3-admin) | 814 | 2026-09-17 | Apache-2.0 | — | Django-Vue3-Admin is a comprehensive basic development platform based on the RBAC (Role-Based A |
| [mo-esmp/Dynamic-Authorization](https://github.com/mo-esmp/Dynamic-Authorization) | 513 | 2026-11-26 | GPL-3.0 | — | Dynamic Role-Based Access Control for ASP.NET Core MVC, Web API, Minimal API, and Razor Pages. |
| [iGeeky/wolf](https://github.com/iGeeky/wolf) | 484 | 2026-07-26 | MIT | — | Wolf is an authentication and authorization system based on Role-Based Access Control (RBAC) fo |

## Cluster 14 — Pipeline vision makanan

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [ultralytics/ultralytics](https://github.com/ultralytics/ultralytics) | 63789 | 2026-11-27 | AGPL-3.0 | — | Ultralytics YOLO27, YOLO26, YOLO11, YOLOv8 — object detection, instance segmentation, semantic  |
| [ultralytics/yolov5](https://github.com/ultralytics/yolov5) | 58319 | 2026-11-23 | AGPL-3.0 | — | Ultralytics YOLOv5 in PyTorch for object detection, instance segmentation, classification, trai |
| [roboflow/supervision](https://github.com/roboflow/supervision) | 51736 | 2026-11-26 | MIT | — | We write your reusable computer vision tools. 💜 |
| [huggingface/pytorch-image-models](https://github.com/huggingface/pytorch-image-models) | 37314 | 2026-11-27 | Apache-2.0 | — | The largest collection of PyTorch image encoders / backbones. Including train, eval, inference, |
| [WZMIAOMIAO/deep-learning-for-image-processing](https://github.com/WZMIAOMIAO/deep-learning-for-image-processing) | 26467 | 2026-01-01 | GPL-3.0 | — | deep learning for image processing including classification and object-detection etc. |
| [cvat-ai/cvat](https://github.com/cvat-ai/cvat) | 17211 | 2026-11-26 | MIT | — | CVAT is a leading data annotation platform for image, video, audio, and 3D datasets. It offers  |
| [PaddlePaddle/PaddleDetection](https://github.com/PaddlePaddle/PaddleDetection) | 14494 | 2026-05-28 | Apache-2.0 | — | Object Detection toolkit based on PaddlePaddle. It supports object detection, instance segmenta |
| [jacobgil/pytorch-grad-cam](https://github.com/jacobgil/pytorch-grad-cam) | 13020 | 2026-11-01 | MIT | — | Advanced AI Explainability for computer vision.  Support for CNNs, Vision Transformers, Classif |
| [Lymphatus/caesium-image-compressor](https://github.com/Lymphatus/caesium-image-compressor) | 6510 | 2026-10-05 | GPL-3.0 | — | Caesium is an image compression software that helps you store, send and share digital pictures, |
| [OpenMOSS/MOSS-Image](https://github.com/OpenMOSS/MOSS-Image) | 3084 | 2026-11-08 | Apache-2.0 | — | Official repository for MOSS-Image, a 5B-parameter base DiT model with high-quality text render |
| [RizwanMunawar/yolov5-object-tracking](https://github.com/RizwanMunawar/yolov5-object-tracking) | 123 | 2025-10-21 | AGPL-3.0 | — | YOLOv5 Object Tracking + Detection + Object Blurring + Streamlit Dashboard Using OpenCV, PyTorc |
| [varungupta31/dashcam_anonymizer](https://github.com/varungupta31/dashcam_anonymizer) | 102 | 2025-09-18 | MIT | — | Code to Blur Human Faces and Vehicle License Plates in Video and Images using a SoTA Object Det |
| [indyka/blur-detection](https://github.com/indyka/blur-detection) | 91 | 2025-03-15 | NO-LICENSE | NO-LICENSE | Image blur detection using opencv-python |

## Cluster 15 — FastAPI + [OI]-compatible client

| Repo | ★ | Push | Lisensi | Tag | Deskripsi (dari API) |
|---|---|---|---|---|---|
| [fastapi/fastapi](https://github.com/fastapi/fastapi) | 105080 | 2026-11-24 | MIT | — | FastAPI framework, high performance, easy to learn, fast to code, ready for production |
| [BerriAI/litellm](https://github.com/BerriAI/litellm) | 63979 | 2026-11-27 | NO-LICENSE | NO-LICENSE | The fastest, litest AI Gateway. Rust core with Python SDK. Call 100+ LLM APIs in OpenAI (or nat |
| [QuantumNous/new-api](https://github.com/QuantumNous/new-api) | 52618 | 2026-11-26 | AGPL-3.0 | — | Open-source AI gateway. Self-hosted LLM gateway with OpenAI-, Claude- and Gemini-compatible API |
| [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template) | 46342 | 2026-11-26 | MIT | — | Full-stack web application template with FastAPI, React, SQLModel, PostgreSQL, Vite, Tailwind C |
| [zhanymkanov/fastapi-best-practices](https://github.com/zhanymkanov/fastapi-best-practices) | 18352 | 2026-08-27 | NO-LICENSE | NO-LICENSE | FastAPI Best Practices and Conventions we used at our startup |
| [Portkey-AI/gateway](https://github.com/Portkey-AI/gateway) | 13456 | 2026-11-20 | MIT | — | A blazing fast AI Gateway with integrated guardrails. Route to 1,600+ LLMs, 50+ AI Guardrails w |
| [mjhea0/awesome-fastapi](https://github.com/mjhea0/awesome-fastapi) | 11797 | 2026-08-24 | CC0-1.0 | — | A curated list of awesome things related to FastAPI |
| [maximhq/bifrost](https://github.com/maximhq/bifrost) | 10060 | 2026-11-27 | Apache-2.0 | — | Open-source, high-performance AI gateway that works as your LLM gateway, MCP gateway and agent  |
| [justlovemaki/AIClient2API](https://github.com/justlovemaki/AIClient2API) | 9007 | 2026-11-26 | GPL-3.0 | — | Self-hosted multi-protocol AI API proxy for Antigravity, Codex, Grok, Kiro, OpenAI, Claude, and |
| [moxiecode/plupload](https://github.com/moxiecode/plupload) | 5609 | 2026-11-17 | AGPL-3.0 | — | Plupload is JavaScript API for building file uploaders. It supports multiple file selection, fi |
| [pytest-dev/pytest-cov](https://github.com/pytest-dev/pytest-cov) | 2083 | 2026-10-18 | MIT | — | Coverage plugin for pytest. |
| [pytest-dev/pytest-mock](https://github.com/pytest-dev/pytest-mock) | 2045 | 2026-11-24 | MIT | — | Thin-wrapper around the mock package for easier use with pytest |
| [ionelmc/pytest-benchmark](https://github.com/ionelmc/pytest-benchmark) | 1461 | 2026-11-01 | BSD-2-Clause | — | pytest fixture for benchmarking code |

## Cluster tertipis

Hasil nyata, bukan target. Cluster di bawah tidak mencapai 13 karena kandidatnya memang habis.

- **Cluster 2 — Food safety / HACCP / inspeksi dapur** (10 repo). HACCP sungguhan hampir tidak ada. Sebagian besar deteksi APD berbasis YOLO kelas tugas akhir, 0-3 bintang.
- **Cluster 5 — Pengadaan publik Indonesia** (11 repo). Mayoritas alat penulisan dokumen tender berbahasa Mandarin. Yang berguna: `openprocurement.api` (API pengadaan publik sungguhan) dan dua parser LPSE/e-Katalog kecil.
- **Cluster 7 — Reverse logistics / wadah kembali** (11 repo). Didominasi repo 1 bintang berspesifikasi satu baris. Tidak ada implementasi pelacakan wadah yang matang.
- **Cluster 9 — Alert & eskalasi insiden** (11 repo). Repo on-call/alerting matang ada (versus-incident, IncidentRelay), tapi semuanya untuk infrastruktur IT, bukan eskalasi keracunan pangan ke orang tua/medis.
- **Cluster 12 — Database gizi** (7 repo). Dataset gizi memang sedikit yang berlisensi terbuka. Yang ada: tabel komposisi China/India, tracker kalori pribadi, dan satu `awesome-*`.

## Kebutuhan yang TIDAK punya referensi OSS layak

Jangan diisi dengan repo pengganti.

| Kebutuhan | Status |
|---|---|
| 1 — Pelacakan ompreng fisik tanpa QR | **tidak ada.** Tidak ditemukan repo yang melacak wadah berpindah pemilik. Harus dirancang sendiri. |
| 3 — Hitung sisa makanan per ompreng | **tipis.** Ada deteksi food waste dari foto; tidak ada yang mengaitkannya ke wadah atau sekolah. |
| 5 — Kontrol operasional dapur (timelapse) | **tidak ada.** Tidak ada repo video timelapse area masak. |
| 8 — Pantangan siswa (alergi) | **tidak ada.** Tidak ditemukan repo yang menangani alergi per siswa di konteks sekolah. |
| 11 — Menu bulanan + redistribusi berlebih | **tipis.** Ada perencana menu; tidak ada yang menangani redistribusi ke sekolah lain. |
| 13 — 1 guru banyak peran | **tidak ada.** Pustaka RBAC generik tidak menyelesaikan beban peran. |

## Batas riset ini

- Metadata (bintang, lisensi, tanggal push, deskripsi, topik) **terverifikasi dari API**.
- Isi kode **belum ditinjau**. Buka dulu sebelum memakai pola apa pun.
- 974 kandidat mentah ada di `docs/RESEARCH-GITHUB-CANDIDATES.json` untuk kurasi ulang.
- Riset ini **tidak** mengubah status BUILD/PARTIAL/MISSING di `docs/research/AUDIT-MINDMAP-VS-DOCS.md`.