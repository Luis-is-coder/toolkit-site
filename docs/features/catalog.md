# Feature: catalog

- **`GET /api/categories`** returns all categories in `sort_order`: `slug`, `title`, `description`, `toolkitCount`.
- **`GET /api/toolkits?category=<slug>`** returns toolkits, newest first: `slug`, `title`, `summary`, `category`, `version`, `testedAt`. `category` is optional; an unknown one gives `404`, a malformed one `400`.
- **`GET /api/toolkits/:slug`** adds `testedWith`, `sha256`, `sizeBytes`, `changelog`, `readme`, `fileTree`, `screenshotUrl` and `licence`. Unknown slug gives `404`.
- **Only published toolkits with a current version** are listed, counted or found. An unpublished one gives the same `404` as one that doesn't exist.
- **Security:** no response ever contains `file_path`, its value or a bucket URL. Columns are listed by name, never `SELECT *`.
