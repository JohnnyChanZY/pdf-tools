// ==================== State ====================
const state = {
    blank: { fileId: null, pageCount: 0, thumbnails: [] },
    mergeA: { fileId: null, pageCount: 0, thumbnails: [] },
    mergeB: { fileId: null, pageCount: 0, thumbnails: [] },
    mergedPages: [], // { fileId, pageIndex, source }
};

// ==================== Tab Switching ====================
document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach((t) => t.classList.remove("active"));
        document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
        tab.classList.add("active");
        document.getElementById(`tab-${tab.dataset.tab}`).classList.add("active");
    });
});

// ==================== Upload Helper ====================
async function uploadPdf(file) {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || "Upload failed");
    }
    return res.json();
}

function setupUploadZone(zoneEl, fileInput, onUploaded) {
    zoneEl.addEventListener("click", () => fileInput.click());

    zoneEl.addEventListener("dragover", (e) => {
        e.preventDefault();
        zoneEl.classList.add("dragover");
    });

    zoneEl.addEventListener("dragleave", () => {
        zoneEl.classList.remove("dragover");
    });

    zoneEl.addEventListener("drop", (e) => {
        e.preventDefault();
        zoneEl.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
    });

    fileInput.addEventListener("change", () => {
        if (fileInput.files[0]) handleFile(fileInput.files[0]);
    });

    function handleFile(file) {
        if (!file.name.toLowerCase().endsWith(".pdf")) {
            alert("Please upload a PDF file.");
            return;
        }
        onUploaded(file);
    }
}

// ==================== Tab 1: Blank Pages ====================
const blankUploadZone = document.getElementById("blank-upload");
const blankFileInput = document.getElementById("blank-file");
const blankWorkspace = document.getElementById("blank-workspace");
const blankThumbs = document.getElementById("blank-thumbs");
const blankInfo = document.getElementById("blank-info");
const blankReset = document.getElementById("blank-reset");
const blankGenerate = document.getElementById("blank-generate");

setupUploadZone(blankUploadZone, blankFileInput, async (file) => {
    try {
        blankUploadZone.querySelector("p").textContent = "Uploading...";
        const data = await uploadPdf(file);
        state.blank = { fileId: data.file_id, pageCount: data.page_count, thumbnails: data.thumbnails };
        renderBlankThumbs();
        blankUploadZone.classList.add("hidden");
        blankWorkspace.classList.remove("hidden");
        blankInfo.textContent = `${file.name} — ${data.page_count} pages`;
    } catch (e) {
        alert("Upload failed: " + e.message);
        blankUploadZone.querySelector("p").textContent = "Drop PDF here or click to upload";
    }
});

blankReset.addEventListener("click", () => {
    state.blank = { fileId: null, pageCount: 0, thumbnails: [] };
    blankThumbs.innerHTML = "";
    blankFileInput.value = "";
    blankWorkspace.classList.add("hidden");
    blankUploadZone.classList.remove("hidden");
    blankUploadZone.querySelector("p").textContent = "Drop PDF here or click to upload";
});

function renderBlankThumbs() {
    blankThumbs.innerHTML = "";
    state.blank.thumbnails.forEach((b64, i) => {
        const card = document.createElement("div");
        card.className = "thumb-card";
        card.dataset.page = i + 1;
        card.innerHTML = `
            <img src="data:image/png;base64,${b64}" alt="Page ${i + 1}">
            <div class="thumb-label">Page ${i + 1}</div>
            <div class="check-mark">✓</div>
        `;
        card.addEventListener("click", () => card.classList.toggle("checked"));
        blankThumbs.appendChild(card);
    });
}

blankGenerate.addEventListener("click", async () => {
    if (!state.blank.fileId) return;

    const positions = [];
    blankThumbs.querySelectorAll(".thumb-card.checked").forEach((card) => {
        positions.push(parseInt(card.dataset.page));
    });

    if (positions.length === 0) {
        alert("Please select at least one page position to insert a blank page after.");
        return;
    }

    try {
        blankGenerate.textContent = "Generating...";
        blankGenerate.disabled = true;

        const res = await fetch("/api/add-blank-pages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ file_id: state.blank.fileId, positions }),
        });

        if (!res.ok) throw new Error("Generation failed");

        const blob = await res.blob();
        downloadBlob(blob, "blank_pages_added.pdf");
    } catch (e) {
        alert("Error: " + e.message);
    } finally {
        blankGenerate.textContent = "Generate PDF";
        blankGenerate.disabled = false;
    }
});

// ==================== Tab 2: Merge PDFs ====================
const mergeUploadZoneA = document.getElementById("merge-upload-a");
const mergeFileInputA = document.getElementById("merge-file-a");
const mergeThumbsA = document.getElementById("merge-thumbs-a");

const mergeUploadZoneB = document.getElementById("merge-upload-b");
const mergeFileInputB = document.getElementById("merge-file-b");
const mergeThumbsB = document.getElementById("merge-thumbs-b");

const mergeResult = document.getElementById("merge-result");
const mergeGenerate = document.getElementById("merge-generate");

setupUploadZone(mergeUploadZoneA, mergeFileInputA, async (file) => {
    await handleMergeUpload(file, "A");
});

setupUploadZone(mergeUploadZoneB, mergeFileInputB, async (file) => {
    await handleMergeUpload(file, "B");
});

async function handleMergeUpload(file, side) {
    const zone = side === "A" ? mergeUploadZoneA : mergeUploadZoneB;
    const thumbsEl = side === "A" ? mergeThumbsA : mergeThumbsB;

    try {
        zone.querySelector("p").textContent = "Uploading...";
        const data = await uploadPdf(file);

        if (side === "A") {
            state.mergeA = { fileId: data.file_id, pageCount: data.page_count, thumbnails: data.thumbnails };
        } else {
            state.mergeB = { fileId: data.file_id, pageCount: data.page_count, thumbnails: data.thumbnails };
        }

        zone.classList.add("hidden");
        thumbsEl.classList.remove("hidden");
        renderMergeSourceThumbs(side);
    } catch (e) {
        alert("Upload failed: " + e.message);
        zone.querySelector("p").textContent = `Upload PDF ${side}`;
    }
}

function renderMergeSourceThumbs(side) {
    const st = side === "A" ? state.mergeA : state.mergeB;
    const thumbsEl = side === "A" ? mergeThumbsA : mergeThumbsB;
    thumbsEl.innerHTML = "";

    st.thumbnails.forEach((b64, i) => {
        const card = document.createElement("div");
        card.className = "thumb-card";
        card.innerHTML = `
            <img src="data:image/png;base64,${b64}" alt="Page ${i + 1}">
            <div class="thumb-label">Page ${i + 1}</div>
        `;
        card.addEventListener("click", () => {
            addMergedPage(st.fileId, i, side);
        });
        thumbsEl.appendChild(card);
    });
}

function addMergedPage(fileId, pageIndex, source) {
    state.mergedPages.push({ fileId, pageIndex, source });
    renderMergedPreview();
}

function removeMergedPage(idx) {
    state.mergedPages.splice(idx, 1);
    renderMergedPreview();
}

function renderMergedPreview() {
    mergeResult.innerHTML = "";

    if (state.mergedPages.length === 0) {
        mergeResult.innerHTML = '<p class="empty-hint">Click pages from left or right to add them here</p>';
        mergeGenerate.disabled = true;
        return;
    }

    mergeGenerate.disabled = false;

    state.mergedPages.forEach((item, idx) => {
        const st = item.source === "A" ? state.mergeA : state.mergeB;
        const b64 = st.thumbnails[item.pageIndex];

        const card = document.createElement("div");
        card.className = "thumb-card";
        card.dataset.idx = idx;
        card.innerHTML = `
            <img src="data:image/png;base64,${b64}" alt="Page ${item.pageIndex + 1}">
            <div class="thumb-label">${item.source} - Page ${item.pageIndex + 1}</div>
            <span class="source-badge badge-${item.source.toLowerCase()}">${item.source}</span>
            <button class="remove-btn" title="Remove">×</button>
        `;
        card.querySelector(".remove-btn").addEventListener("click", (e) => {
            e.stopPropagation();
            removeMergedPage(idx);
        });
        mergeResult.appendChild(card);
    });

    // Initialize SortableJS for drag-and-drop
    if (mergeResult._sortable) mergeResult._sortable.destroy();
    mergeResult._sortable = new Sortable(mergeResult, {
        animation: 200,
        ghostClass: "sortable-ghost",
        onEnd: (evt) => {
            const moved = state.mergedPages.splice(evt.oldIndex, 1)[0];
            state.mergedPages.splice(evt.newIndex, 0, moved);
            renderMergedPreview();
        },
    });
}

mergeGenerate.addEventListener("click", async () => {
    if (state.mergedPages.length === 0) return;

    try {
        mergeGenerate.textContent = "Merging...";
        mergeGenerate.disabled = true;

        const pages = state.mergedPages.map((p) => ({
            file_id: p.fileId,
            page_index: p.pageIndex,
        }));

        const res = await fetch("/api/merge", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pages }),
        });

        if (!res.ok) throw new Error("Merge failed");

        const blob = await res.blob();
        downloadBlob(blob, "merged.pdf");
    } catch (e) {
        alert("Error: " + e.message);
    } finally {
        mergeGenerate.textContent = "Merge & Download";
        mergeGenerate.disabled = false;
    }
});

// ==================== Utilities ====================
function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
