import request from "@/utils/request";

export function uploadInit(data, signal = undefined) {
  // name: file.name,
  return request.post("/bigFileUpload/bigFile/uploadInit", data, {
    signal,
  });
}
export function uploadComplete(data, signal = undefined) {
  return request.post("/bigFileUpload/bigFile/uploadComplete", data, {
    signal,
  });
}
export function uploadPart(data, signal, onUploadProgress) {
  return request.post("/bigFileUpload/bigFile/uploadPart", data, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
    signal,
    onUploadProgress,
  });
}
export function uploadSearch(data, signal = undefined) {
  return request.post("/bigFileUpload/bigFile/uploadSearch", data, {
    signal,
  });
}

/**
 * 大文件 静态/REST 地址前缀
 * - 开发：VITE_API_BASEURL=/api → vite 代理 /api/bigFileUpload → 后端 :3000
 * - 生产：nginx location ^/api/bigFileUpload/ → 后端 :3000
 * 两个环境复用同一条上传代理规则，预览/下载不需要新加代理
 */
const FILE_BASE = `${import.meta.env.VITE_API_BASEURL}/bigFileUpload`;

/** 获取已上传的大文件列表（含大小、修改时间） */
export function getUploadFileList() {
  return request.get("/bigFileUpload/bigFile/uploadFiles");
}

/** 文件静态预览地址（图片直接放 <img>，视频 <video>，PDF <iframe>） */
export function buildPreviewUrl(file) {
  return `${FILE_BASE}/bigFiles/mergeFile/${file.fileId}/${encodeURIComponent(
    file.name,
  )}`;
}

/** 文件下载地址（后端带 Content-Disposition，强制下载并保留中文文件名） */
export function buildDownloadUrl(file) {
  return `${FILE_BASE}/bigFile/download?fileId=${file.fileId}&name=${encodeURIComponent(
    file.name,
  )}`;
}
