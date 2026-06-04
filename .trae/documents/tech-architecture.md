## 1. 架构设计

```mermaid
flowchart TB
    subgraph "前端层 Frontend"
        A["React SPA"] --> B["HTML5 Canvas 画布引擎"]
        A --> C["状态管理 Zustand"]
        A --> D["API Client"]
    end

    subgraph "后端层 Backend"
        E["FastAPI 网关"] --> F["图像修复服务"]
        E --> G["OCR 识别服务"]
        E --> H["文件管理服务"]
        F --> I["LaMa / Stable Diffusion Inpainting 模型"]
        G --> J["PaddleOCR / TrOCR 古籍模型"]
    end

    subgraph "数据层 Data"
        K["本地文件存储（原图/遮罩/修复图）"]
        L["SQLite 元数据库"]
    end

    D -->|"HTTP REST + SSE"| E
    F --> K
    G --> K
    H --> K
    H --> L
```

## 2. 技术说明

- **前端**：React@18 + TailwindCSS@3 + Vite + Zustand（状态管理）+ HTML5 Canvas（画布交互）
- **初始化工具**：Vite（前端）、Poetry（后端依赖管理）
- **后端**：Python FastAPI + Uvicorn
- **AI 模型**：
  - 图像修复：LaMa（Large Mask Inpainting）或 Stable Diffusion Inpainting
  - OCR：PaddleOCR（支持繁体中文）配合古籍版式分析后处理
- **数据库**：SQLite（项目元数据、OCR 结果存储）
- **通信方式**：REST API + SSE（Server-Sent Events，用于修复/识别进度推送）

## 3. 路由定义

| 路由 | 用途 |
|------|------|
| `/` | 重定向至工作台 |
| `/workspace` | 工作台页面——画布浏览、画笔标注、图像修复 |
| `/workspace/:id` | 指定残卷的工作台 |
| `/extraction/:id` | 文字提取页面——OCR 结果展示与校对 |
| `/projects` | 项目管理页面——残卷列表与上传 |

## 4. API 定义

### 4.1 图像修复 API

**POST** `/api/inpaint`

```typescript
interface InpaintRequest {
  image: File;
  mask: File;
  model: "lama" | "sd-inpaint";
  parameters?: {
    dilate_radius?: number;
    inpaint_strength?: number;
  };
}

interface InpaintResponse {
  task_id: string;
  status: "queued" | "processing" | "completed" | "failed";
}

interface InpaintResult {
  task_id: string;
  status: "completed" | "failed";
  repaired_image_url: string;
  processing_time_ms: number;
}
```

### 4.2 OCR 识别 API

**POST** `/api/ocr`

```typescript
interface OcrRequest {
  image_url: string;
  model: "paddleocr-classical" | "trocr-classical";
  parameters?: {
    confidence_threshold?: number;
    layout_analysis?: boolean;
    vertical_layout?: boolean;
  };
}

interface OcrResponse {
  task_id: string;
  status: "queued" | "processing" | "completed" | "failed";
}

interface OcrResult {
  task_id: string;
  status: "completed" | "failed";
  columns: OcrColumn[];
  raw_text: string;
  processing_time_ms: number;
}

interface OcrColumn {
  column_index: number;
  bbox: [number, number, number, number];
  characters: OcrCharacter[];
}

interface OcrCharacter {
  char: string;
  bbox: [number, number, number, number];
  confidence: number;
}
```

### 4.3 进度推送 SSE

**GET** `/api/tasks/{task_id}/stream`

```typescript
interface TaskProgressEvent {
  task_id: string;
  progress: number;
  stage: string;
  message: string;
}
```

### 4.4 文件管理 API

```typescript
interface UploadResponse {
  file_id: string;
  filename: string;
  url: string;
  width: number;
  height: number;
}

interface Project {
  id: string;
  name: string;
  description: string;
  original_image_url: string;
  mask_image_url: string | null;
  repaired_image_url: string | null;
  status: "pending" | "masking" | "repairing" | "ocr" | "completed";
  created_at: string;
  updated_at: string;
}
```

**GET** `/api/projects` — 获取项目列表
**POST** `/api/projects` — 创建项目（上传扫描件）
**GET** `/api/projects/{id}` — 获取项目详情
**PATCH** `/api/projects/{id}` — 更新项目
**DELETE** `/api/projects/{id}` — 删除项目
**POST** `/api/projects/{id}/mask` — 上传/更新遮罩图
**GET** `/api/projects/{id}/export` — 导出结构化数据

### 4.5 导出 API

**GET** `/api/projects/{id}/export?format=json|txt|tei-xml`

```typescript
interface ExportResponse {
  download_url: string;
  format: "json" | "txt" | "tei-xml";
  filename: string;
}
```

## 5. 服务端架构图

```mermaid
flowchart LR
    A["FastAPI Router"] --> B["InpaintController"]
    A --> C["OcrController"]
    A --> D["ProjectController"]
    B --> E["InpaintService"]
    C --> F["OcrService"]
    D --> G["ProjectService"]
    E --> H["AI Model Runner"]
    F --> H
    G --> I["SQLite Repository"]
    G --> J["File Storage"]
```

## 6. 数据模型

### 6.1 数据模型定义

```mermaid
erdiagram
    Project {
        string id PK
        string name
        string description
        string original_image_path
        string mask_image_path
        string repaired_image_path
        string status
        datetime created_at
        datetime updated_at
    }
    OcrResult {
        string id PK
        string project_id FK
        string model_name
        float confidence_avg
        int column_count
        int char_count
        datetime created_at
    }
    OcrColumn {
        string id PK
        string result_id FK
        int column_index
        string bbox
        string text
    }
    OcrCharacter {
        string id PK
        string column_id FK
        string char
        string bbox
        float confidence
        int position_in_column
    }
    InpaintTask {
        string id PK
        string project_id FK
        string model_name
        string status
        int processing_time_ms
        string parameters_json
        datetime created_at
    }
    Project ||--o{ OcrResult : "has"
    Project ||--o{ InpaintTask : "has"
    OcrResult ||--o{ OcrColumn : "contains"
    OcrColumn ||--o{ OcrCharacter : "contains"
```

### 6.2 数据定义语言

```sql
CREATE TABLE projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT DEFAULT '',
    original_image_path TEXT NOT NULL,
    mask_image_path TEXT,
    repaired_image_path TEXT,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','masking','repairing','ocr','completed')),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE inpaint_tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','completed','failed')),
    processing_time_ms INTEGER,
    parameters_json TEXT DEFAULT '{}',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ocr_results (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    confidence_avg REAL,
    column_count INTEGER,
    char_count INTEGER,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE ocr_columns (
    id TEXT PRIMARY KEY,
    result_id TEXT NOT NULL REFERENCES ocr_results(id) ON DELETE CASCADE,
    column_index INTEGER NOT NULL,
    bbox TEXT NOT NULL,
    text TEXT NOT NULL
);

CREATE TABLE ocr_characters (
    id TEXT PRIMARY KEY,
    column_id TEXT NOT NULL REFERENCES ocr_columns(id) ON DELETE CASCADE,
    char TEXT NOT NULL,
    bbox TEXT NOT NULL,
    confidence REAL NOT NULL,
    position_in_column INTEGER NOT NULL
);

CREATE INDEX idx_projects_status ON projects(status);
CREATE INDEX idx_inpaint_tasks_project ON inpaint_tasks(project_id);
CREATE INDEX idx_ocr_results_project ON ocr_results(project_id);
CREATE INDEX idx_ocr_columns_result ON ocr_columns(result_id);
CREATE INDEX idx_ocr_characters_column ON ocr_characters(column_id);
```
