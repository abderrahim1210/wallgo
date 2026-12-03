import {
    FileText,
    FileSpreadsheet,
    FileArchive,
    FileCode,
    File,
} from "lucide-react";

export function formatFileSize(bytes?: number): string {
    if (!bytes || bytes <= 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getDocumentIcon(fileName: string, mimeType?: string) {
    const lower = fileName.toLowerCase();
    const mime = (mimeType || "").toLowerCase();

    if (
        lower.endsWith(".pdf") ||
        lower.endsWith(".doc") ||
        lower.endsWith(".docx") ||
        lower.endsWith(".txt") ||
        mime.includes("pdf") ||
        mime.includes("word") ||
        mime.includes("text")
    ) {
        return FileText;
    }

    if (
        lower.endsWith(".xls") ||
        lower.endsWith(".xlsx") ||
        lower.endsWith(".csv") ||
        mime.includes("sheet") ||
        mime.includes("excel")
    ) {
        return FileSpreadsheet;
    }

    if (
        lower.endsWith(".zip") ||
        lower.endsWith(".rar") ||
        lower.endsWith(".7z") ||
        mime.includes("zip") ||
        mime.includes("archive")
    ) {
        return FileArchive;
    }

    if (
        lower.endsWith(".json") ||
        lower.endsWith(".js") ||
        lower.endsWith(".ts") ||
        lower.endsWith(".tsx") ||
        lower.endsWith(".php")
    ) {
        return FileCode;
    }

    return File;
}