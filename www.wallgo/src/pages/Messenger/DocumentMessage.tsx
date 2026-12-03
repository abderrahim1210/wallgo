import React from "react";
import { Download, ExternalLink } from "lucide-react";
import { formatFileSize, getDocumentIcon } from "./documentHelpers";

interface DocumentMessageProps {
  fileUrl: string;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  isOwn?: boolean;
}

export const DocumentMessage: React.FC<DocumentMessageProps> = ({
  fileUrl,
  fileName,
  fileSize,
  mimeType,
  isOwn = false,
}) => {
  const icon = React.createElement(getDocumentIcon(fileName, mimeType), {
    className: "h-5 w-5",
  });
  const formattedSize = formatFileSize(fileSize);

  return (
    <div
      className={`flex items-center gap-3 rounded-xl border p-3 max-w-xs transition ${
        isOwn
          ? "bg-white/15 border-white/20 text-white"
          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100"
      }`}
    >
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          isOwn
            ? "bg-white/20 text-white"
            : "bg-blue-500/10 text-blue-600 dark:text-blue-400"
        }`}
      >
        {icon}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium" title={fileName}>
          {fileName}
        </p>
        {formattedSize && (
          <p
            className={`text-xs ${
              isOwn ? "text-white/75" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {formattedSize}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <a
          href={fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open"
          className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 transition"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        <a
          href={fileUrl}
          download={fileName}
          title="Download"
          className="rounded-lg p-1.5 hover:bg-black/10 dark:hover:bg-white/10 transition"
        >
          <Download className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
};