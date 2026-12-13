<template>
  <div class="file-preview-page">
    <!-- 顶部工具栏 -->
    <div class="toolbar">
      <el-input
        v-model="keyword"
        class="toolbar__search"
        placeholder="搜索文件名"
        clearable
        :prefix-icon="Search"
      />
      <el-button type="primary" :icon="Refresh" @click="fetchList">
        刷新
      </el-button>
    </div>

    <!-- 加载中 -->
    <div v-if="loading" class="state-block">
      <el-skeleton :rows="6" animated />
    </div>

    <!-- 加载失败 -->
    <div v-else-if="loadError" class="state-block">
      <el-result icon="error" title="文件列表加载失败" :sub-title="loadError">
        <template #extra>
          <el-button type="primary" @click="fetchList">重试</el-button>
        </template>
      </el-result>
    </div>

    <!-- 空列表 -->
    <div v-else-if="filteredList.length === 0" class="state-block">
      <el-empty
        :description="
          keyword ? '没有匹配的文件' : '暂无上传成功的文件'
        "
      >
        <template v-if="!keyword">
          <el-button type="primary" @click="fetchList">重新加载</el-button>
        </template>
      </el-empty>
    </div>

    <!-- 文件表格 -->
    <el-table
      v-else
      :data="filteredList"
      row-key="fileId"
      class="file-table"
      :default-sort="{ prop: 'updateTime', order: 'descending' }"
    >
      <el-table-column label="文件信息" min-width="260">
        <template #default="{ row }">
          <div class="file-cell">
            <!-- 图片文件：显示真实缩略图，加载失败自动回退为图标 -->
            <div v-if="row.fileKind === 'image'" class="file-thumb">
              <img
                v-if="!thumbFailed(row)"
                :src="buildPreviewUrl(row)"
                class="file-thumb__img"
                :alt="row.name"
                loading="lazy"
                referrerpolicy="no-referrer"
                @error="markThumbFailed(row)"
              />
              <el-icon
                v-else
                :class="['file-icon', 'file-icon--' + row.fileKind]"
                :size="20"
              >
                <component :is="iconOf(row)" />
              </el-icon>
            </div>
            <!-- 非图片文件：类型图标 -->
            <el-icon
              v-else
              :class="['file-icon', 'file-icon--' + row.fileKind]"
              :size="22"
            >
              <component :is="iconOf(row)" />
            </el-icon>
            <div class="file-cell__meta">
              <span class="file-cell__name" :title="row.name">
                {{ row.name }}
              </span>
              <span v-if="row.size == null" class="file-tag-invalid">
                文件已失效
              </span>
              <span v-else class="file-cell__size">{{
                formatSize(row.size)
              }}</span>
            </div>
          </div>
        </template>
      </el-table-column>

      <el-table-column label="类型" width="100" align="center">
        <template #default="{ row }">
          <el-tag :type="tagOf(row)" size="small" effect="light">
            {{ extOf(row.name) || "未知" }}
          </el-tag>
        </template>
      </el-table-column>

      <el-table-column
        label="最后更新"
        width="180"
        align="center"
        prop="updateTime"
        sortable
        :sort-method="(a, b) => (a.updateTime ? new Date(a.updateTime).getTime() : 0) - (b.updateTime ? new Date(b.updateTime).getTime() : 0)"
      >
        <template #default="{ row }">
          {{ row.updateTime ? dayjs(row.updateTime).format("YYYY-MM-DD HH:mm") : "-" }}
        </template>
      </el-table-column>

      <el-table-column label="操作" width="180" align="center" fixed="right">
        <template #default="{ row }">
          <el-button
            type="primary"
            link
            :icon="View"
            :disabled="!row.previewable || row.size == null"
            @click="openPreview(row)"
          >
            预览
          </el-button>
          <el-button
            type="primary"
            link
            :icon="Download"
            :disabled="row.size == null"
            @click="downloadFile(row)"
          >
            下载
          </el-button>
        </template>
      </el-table-column>
    </el-table>

    <!-- 预览弹窗 -->
    <el-dialog
      v-model="previewVisible"
      :title="previewFile ? previewFile.name : ''"
      width="70%"
      top="5vh"
      :close-on-click-modal="false"
      destroy-on-close
      @close="cleanupPreview"
    >
      <!-- 无在线预览类型：只给下载 -->
      <div
        v-if="previewFile && !previewFile.previewable"
        class="preview-fallback"
      >
        <el-icon :size="56" color="#909399"><Document /></el-icon>
        <p class="preview-fallback__text">
          该文件类型暂不支持在线预览
        </p>
        <el-button type="primary" :icon="Download" @click="downloadFile(previewFile)">
          下载查看
        </el-button>
      </div>

      <!-- 图片预览（支持放大缩小） -->
      <div
        v-else-if="previewFile && previewFile.fileKind === 'image'"
        class="preview-media"
      >
        <el-image
          :key="previewFile.fileId + mediaNonce"
          :src="previewUrl()"
          :preview-src-list="[previewUrl()]"
          :preview-teleported="true"
          fit="contain"
          class="preview-media__img"
          :lazy="false"
          :alt="previewFile.name"
          @error="mediaFailed"
        >
          <template #placeholder>
            <el-icon class="preview-media__loading" :size="28">
              <Loading />
            </el-icon>
          </template>
          <template #error="{ $event }">
            <div class="preview-media__fail">
              <el-icon :size="40" color="#f56c6c"><WarningFilled /></el-icon>
              <p>图片加载失败</p>
              <el-button size="small" @click="retryMedia">重新加载</el-button>
            </div>
          </template>
        </el-image>
      </div>

      <!-- 视频预览 -->
      <div
        v-else-if="previewFile && previewFile.fileKind === 'video'"
        class="preview-media"
      >
        <video
          :key="previewFile.fileId + mediaNonce"
          :src="previewUrl()"
          controls
          class="preview-media__video"
          @error="mediaFailed"
        />
        <div v-if="mediaError" class="preview-media__fail">
          <el-icon :size="40" color="#f56c6c"><WarningFilled /></el-icon>
          <p>视频加载失败（该格式可能不受浏览器支持）</p>
          <el-button size="small" @click="retryMedia">重新加载</el-button>
        </div>
      </div>

      <!-- 音频预览 -->
      <div
        v-else-if="previewFile && previewFile.fileKind === 'audio'"
        class="preview-audio"
      >
        <audio
          :key="previewFile.fileId + mediaNonce"
          :src="previewUrl()"
          controls
          class="preview-audio__el"
          @error="mediaFailed"
        />
        <div v-if="mediaError" class="preview-media__fail">
          <el-icon :size="40" color="#f56c6c"><WarningFilled /></el-icon>
          <p>音频加载失败</p>
          <el-button size="small" @click="retryMedia">重新加载</el-button>
        </div>
      </div>

      <!-- PDF 预览 -->
      <div
        v-else-if="previewFile && previewFile.fileKind === 'pdf'"
        class="preview-media"
      >
        <iframe :key="previewFile.fileId + mediaNonce" :src="previewUrl()" class="preview-media__pdf" title="PDF 预览" />
      </div>

      <!-- 弹窗底部操作 -->
      <template #footer>
        <el-button @click="previewVisible = false">关闭</el-button>
        <el-button
          v-if="previewFile"
          type="primary"
          :icon="Download"
          :disabled="previewFile.size == null"
          @click="downloadFile(previewFile)"
        >
          下载文件
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import dayjs from "dayjs";
import { ElMessage } from "element-plus";
import {
  getUploadFileList,
  buildPreviewUrl,
  buildDownloadUrl,
} from "@/api/bigFile";
import {
  Search,
  Refresh,
  View,
  Download,
  Loading,
  WarningFilled,
  Picture,
  Film,
  Headset,
  Document,
} from "@element-plus/icons-vue";

/* ---------------- 类型识别 ---------------- */
const IMAGE_EXT = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];
const VIDEO_EXT = ["mp4", "mkv", "webm", "mov", "avi"];
const AUDIO_EXT = ["mp3", "wav", "m4a", "flac", "ogg"];
const TEXT_EXT = ["pdf", "txt", "md", "csv", "json", "html", "log", "js", "css"];

const extOf = (name) =>
  (name || "").split(".").pop()?.toLowerCase() || "";

const kindOf = (name) => {
  const ext = extOf(name);
  if (IMAGE_EXT.includes(ext)) return "image";
  if (VIDEO_EXT.includes(ext)) return "video";
  if (AUDIO_EXT.includes(ext)) return "audio";
  if (ext === "pdf") return "pdf";
  if (TEXT_EXT.includes(ext)) return "text";
  return "other";
};

// 补充前端可预览标记：后端列表接口没有该字段，前端按扩展名判断
// （后端只保证文件存在，预览能力由前端按类型决定）
const decorate = (list) =>
  list.map((item) => {
    const kind = kindOf(item.name);
    return {
      ...item,
      fileKind: kind,
      previewable: ["image", "video", "audio", "pdf"].includes(kind),
    };
  });

/* ---------------- 列表加载 ---------------- */
const loading = ref(false);
const loadError = ref("");
const fileList = ref([]);
const keyword = ref("");

const filteredList = computed(() => {
  const kw = keyword.value.trim().toLowerCase();
  return kw
    ? fileList.value.filter((item) =>
        item.name.toLowerCase().includes(kw),
      )
    : fileList.value;
});

const fetchList = async () => {
  loading.value = true;
  loadError.value = "";
  try {
    const { data } = await getUploadFileList();
    fileList.value = decorate(Array.isArray(data) ? data : []);
  } catch (error) {
    // request 拦截器已弹过全局提示，这里只记录本地失败状态供页面展示
    loadError.value =
      error?.response?.data?.message || "网络异常，请稍后重试";
  } finally {
    loading.value = false;
  }
};

/* ---------------- 展示辅助 ---------------- */
// 缩略图加载失败记录（同一文件失败后不再重试，直接回退图标）
const failedThumbs = new Set();
const markThumbFailed = (row) => failedThumbs.add(row.fileId);
const thumbFailed = (row) => failedThumbs.has(row.fileId);
const formatSize = (bytes) => {
  if (bytes == null) return "-";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
};

const iconOf = (row) =>
  ({
    image: Picture,
    video: Film,
    audio: Headset,
    pdf: Document,
    text: Document,
    other: Document,
  })[row.fileKind] || Document;

const tagOf = (row) =>
  ({
    image: "success",
    video: "primary",
    audio: "warning",
    pdf: "danger",
    text: "info",
    other: "info",
  })[row.fileKind] || "info";

/* ---------------- 预览弹窗 ---------------- */
const previewVisible = ref(false);
const previewFile = ref(null);
const mediaError = ref(false);
// 重试时变化一次，强制 <video>/<el-image> 重新请求
const mediaNonce = ref(0);

const previewUrl = () =>
  previewFile.value ? buildPreviewUrl(previewFile.value) : "";

const openPreview = (row) => {
  previewFile.value = row;
  mediaError.value = false;
  previewVisible.value = true;
};

const mediaFailed = () => {
  mediaError.value = true;
};

const retryMedia = () => {
  mediaError.value = false;
  mediaNonce.value++;
};

const cleanupPreview = () => {
  previewFile.value = null;
  mediaError.value = false;
};

/* ---------------- 下载 ---------------- */
const downloadFile = (row) => {
  if (row.size == null) {
    ElMessage.warning("该文件在服务端已失效，无法下载");
    return;
  }
  // 用 <a> 触发，保留后端 Content-Disposition 的中文文件名
  const link = document.createElement("a");
  link.href = buildDownloadUrl(row);
  link.download = row.name; // 同源时生效；跨域时由后端响应头决定，无副作用
  document.body.appendChild(link);
  link.click();
  link.remove();
};

onMounted(fetchList);
</script>

<style scoped lang="scss">
.file-preview-page {
  padding: 16px;
}

.toolbar {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;

  &__search {
    width: 280px;
  }
}

.state-block {
  padding: 24px 0;
}

.file-table {
  .file-cell {
    display: flex;
    align-items: center;
    gap: 10px;

    &__meta {
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    &__name {
      font-weight: 500;
      color: #303133;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      max-width: 220px;
    }

    &__size {
      font-size: 12px;
      color: #909399;
    }
  }

  .file-icon {
    flex-shrink: 0;
    padding: 6px;
    border-radius: 8px;
    background: #f5f7fa;

    &--image {
      color: #67c23a;
    }
    &--video {
      color: #409eff;
    }
    &--audio {
      color: #e6a23c;
    }
    &--pdf {
      color: #f56c6c;
    }
  }

  .file-thumb {
    flex-shrink: 0;
    width: 44px;
    height: 44px;
    border-radius: 8px;
    overflow: hidden;
    background: #f5f7fa;
    display: flex;
    align-items: center;
    justify-content: center;

    &__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }

  .file-tag-invalid {
    font-size: 12px;
    color: #f56c6c;
  }
}

/* ---------- 弹窗内媒体区 ---------- */
.preview-media {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-height: 400px;
  background: #1f2329;
  border-radius: 8px;
  padding: 16px;

  &__img {
    max-width: 100%;
    max-height: 62vh;

    :deep(.el-image) {
      width: 100%;
      height: 62vh;
      object-fit: contain;
    }
  }

  &__video {
    width: 100%;
    max-height: 62vh;
    background: #000;
    border-radius: 4px;
  }

  &__pdf {
    width: 100%;
    height: 62vh;
    border: none;
    background: #fff;
  }

  &__loading {
    color: #fff;
  }

  &__fail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    color: #e5eaf3;

    p {
      margin: 0;
      font-size: 14px;
    }
  }
}

.preview-audio {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  min-height: 200px;
  background: #1f2329;
  border-radius: 8px;
  padding: 24px;

  &__el {
    width: 100%;
  }
}

.preview-fallback {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 60px 0;

  &__text {
    margin: 0;
    color: #606266;
    font-size: 14px;
  }
}
</style>
