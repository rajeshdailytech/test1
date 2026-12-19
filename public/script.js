const API = {
    folders: "/api/folders",
    images: "/api/images"
};

let currentImages = [];
let currentIndex = 0;


/**
 * Initialize website
 */
document.addEventListener("DOMContentLoaded", () => {

    loadFolders();

    document.getElementById("close-modal")
        .addEventListener("click", closeModal);

    document.getElementById("prev-image")
        .addEventListener("click", showPrevious);

    document.getElementById("next-image")
        .addEventListener("click", showNext);

});


/**
 * Load gallery folders
 */
async function loadFolders() {

    const container =
        document.getElementById("categories");

    try {

        const response = await fetch(API.folders);

        if (!response.ok) {
            throw new Error("Unable to retrieve folders");
        }

        const folders = await response.json();

        if (!Array.isArray(folders)) {
            throw new Error(folders.error || "Invalid folder response");
        }

        container.replaceChildren();

        if (folders.length === 0) {
            showStatus("No gallery folders found.");
            return;
        }

        folders.forEach((folder, index) => {

            const button = document.createElement("button");

            button.className = "category-button";

            button.textContent = folder.name;

            button.addEventListener("click", () => {

                document.querySelectorAll(".category-button")
                    .forEach(btn => btn.classList.remove("active"));

                button.classList.add("active");

                loadImages(folder.id);

            });

            container.appendChild(button);

            if (index === 0) {
                button.classList.add("active");
                loadImages(folder.id);
            }

        });

    } catch (error) {

        showStatus("Error loading galleries: " + error.message);

    }
}


/**
 * Load images from selected folder
 */
async function loadImages(folderId) {

    const grid =
        document.getElementById("gallery-grid");

    grid.replaceChildren();

    showStatus("Loading photos...");

    try {

        const response = await fetch(
            API.images + "?folderId=" + encodeURIComponent(folderId)
        );

        if (!response.ok) {
            throw new Error("Unable to retrieve images");
        }

        const images = await response.json();

        if (!Array.isArray(images)) {
            throw new Error(images.error || "Invalid image response");
        }

        currentImages = images;

        if (images.length === 0) {
            showStatus("No photos available in this gallery.");
            return;
        }

        showStatus("");

        images.forEach((image, index) => {

            const card = document.createElement("div");

            card.className = "gallery-card";

            const img = document.createElement("img");

            img.src = image.imageUrl;

            img.alt = image.name;

            img.loading = "lazy";

            img.onerror = () => {
                img.alt = "Image could not be loaded";
            };

            const name = document.createElement("div");

            name.className = "image-name";

            name.textContent = image.name;

            card.appendChild(img);

            card.appendChild(name);

            card.addEventListener("click", () => {
                openModal(index);
            });

            grid.appendChild(card);

        });

    } catch (error) {

        showStatus("Error loading images: " + error.message);

    }

}


/**
 * Show image preview
 */
function openModal(index) {

    currentIndex = index;

    updateModal();

    document.getElementById("image-modal")
        .classList.add("show");

}


/**
 * Update preview
 */
function updateModal() {

    const image = currentImages[currentIndex];

    document.getElementById("modal-image").src =
        image.imageUrl;

    document.getElementById("modal-caption").textContent =
        image.name;

}


/**
 * Previous image
 */
function showPrevious() {

    if (!currentImages.length) return;

    currentIndex =
        (currentIndex - 1 + currentImages.length)
        % currentImages.length;

    updateModal();

}


/**
 * Next image
 */
function showNext() {

    if (!currentImages.length) return;

    currentIndex =
        (currentIndex + 1) % currentImages.length;

    updateModal();

}


/**
 * Close preview
 */
function closeModal() {

    document.getElementById("image-modal")
        .classList.remove("show");

}


/**
 * Show status
 */
function showStatus(message) {

    document.getElementById("gallery-status")
        .textContent = message;

}


/**
 * Keyboard navigation
 */
document.addEventListener("keydown", event => {

    const modal =
        document.getElementById("image-modal");

    if (!modal.classList.contains("show")) return;

    if (event.key === "Escape") closeModal();

    if (event.key === "ArrowRight") showNext();

    if (event.key === "ArrowLeft") showPrevious();

});