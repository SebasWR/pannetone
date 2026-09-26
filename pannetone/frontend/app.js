// DOM Elements
const form = document.getElementById('add-product-form');
const imageInput = document.getElementById('image');
const imagePreview = document.getElementById('image-preview');
const uploadIcon = document.getElementById('upload-icon');
const fileNameDisplay = document.getElementById('file-name');
const inventoryGrid = document.getElementById('inventory-grid');
const emptyState = document.getElementById('empty-state');
const totalItemsDisplay = document.getElementById('total-items');
const searchInput = document.getElementById('search-input');
const submitButton = document.getElementById('submit-button');
const cancelButton = document.getElementById('cancel-button');
const formTitle = document.getElementById('form-title');
const categoryInput = document.getElementById('category');
const categoryFilter = document.getElementById('category-filter');
const statusFilter = document.getElementById('status-filter');
const summaryProducts = document.getElementById('summary-products');
const summaryUnits = document.getElementById('summary-units');
const summaryExpiring = document.getElementById('summary-expiring');
const summaryLowStock = document.getElementById('summary-low-stock');

const LOW_STOCK_LIMIT = 5;
let selectedImageBase64 = null;
let products = [];
let editingProductId = null;

// Initialize Application
async function init() {
    document.getElementById('expiry').min = getTodayString();
    await loadProducts();
    renderProducts();
    setupEventListeners();
    subscribeToUpdates();
}

// Load the shared inventory from the Node server
async function loadProducts() {
    try {
        const response = await fetch('/api/products');
        if (!response.ok) throw new Error('No se pudo cargar el inventario');
        products = await response.json();
    } catch (error) {
        showToast('No se pudo conectar con el servidor', 'error');
    }
}

function subscribeToUpdates() {
    const events = new EventSource('/api/events');
    events.onmessage = event => {
        products = JSON.parse(event.data);
        renderProducts(searchInput.value);
    };
    events.onerror = () => {
        events.close();
    }
}

async function saveProduct(product, method = 'POST') {
    const url = method === 'POST' ? '/api/products' : `/api/products/${product.id}`;
    const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(product)
    });
    if (!response.ok) throw new Error('No se pudo guardar el producto');
}

async function removeProduct(id) {
    const response = await fetch(`/api/products/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('No se pudo eliminar el producto');
}

// Format Date to localized string
function formatDate(dateString) {
    const options = { year: 'numeric', month: 'short', day: 'numeric' };
    // Adding a generic time to prevent timezone shift issues for simple dates
    const date = new Date(dateString + 'T12:00:00');
    return date.toLocaleDateString('es-ES', options);
}

function formatCreatedAt(dateString) {
    if (!dateString) return 'Registro anterior';
    const date = new Date(dateString);
    return date.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// Check if date is near or past
function getExpiryStatus(dateString) {
    const today = new Date();
    today.setHours(0,0,0,0);
    const expiry = new Date(dateString + 'T12:00:00');
    expiry.setHours(0,0,0,0);
    
    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 

    if (diffDays < 0) return { class: 'bg-red-100 text-red-700 border-red-200', text: 'Vencido', filter: 'expired' };
    if (diffDays <= 2) return { class: 'bg-orange-100 text-orange-700 border-orange-200', text: 'Vence pronto', filter: 'soon' };
    return { class: 'bg-green-100 text-green-700 border-green-200', text: 'Fresco', filter: 'fresh' };
}

function getTodayString() {
    return new Date().toISOString().split('T')[0];
}

// Handle Image Selection and Compress it
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    fileNameDisplay.textContent = file.name;

    const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = function() {
            // Compress image using canvas to save LocalStorage space
            const canvas = document.createElement('canvas');
            const MAX_WIDTH = 500;
            const MAX_HEIGHT = 500;
            let width = img.width;
            let height = img.height;

            if (width > height) {
                if (width > MAX_WIDTH) {
                    height *= MAX_WIDTH / width;
                    width = MAX_WIDTH;
                }
            } else {
                if (height > MAX_HEIGHT) {
                    width *= MAX_HEIGHT / height;
                    height = MAX_HEIGHT;
                }
            }
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);
            
            selectedImageBase64 = canvas.toDataURL('image/jpeg', 0.7); // 70% quality jpeg
            
            // Update UI
            imagePreview.src = selectedImageBase64;
            imagePreview.classList.remove('hidden');
            uploadIcon.classList.add('hidden');
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

// Render Products Grid
function renderProducts(filterText = '') {
    inventoryGrid.innerHTML = '';
    
    const filteredProducts = products.filter(product => {
        const matchesName = product.name.toLowerCase().includes(filterText.toLowerCase());
        const matchesCategory = !categoryFilter.value || (product.category || 'Panadería') === categoryFilter.value;
        const matchesStatus = !statusFilter.value || getExpiryStatus(product.expiry).filter === statusFilter.value;
        return matchesName && matchesCategory && matchesStatus;
    });
    
    totalItemsDisplay.textContent = products.length;
    summaryProducts.textContent = products.length;
    summaryUnits.textContent = products.reduce((total, product) => total + Number(product.quantity || 0), 0);
    summaryExpiring.textContent = products.filter(product => getExpiryStatus(product.expiry).filter === 'soon').length;
    summaryLowStock.textContent = products.filter(product => Number(product.quantity || 0) < LOW_STOCK_LIMIT).length;

    if (filteredProducts.length === 0) {
        emptyState.classList.remove('hidden');
        emptyState.classList.add('flex');
    } else {
        emptyState.classList.add('hidden');
        emptyState.classList.remove('flex');
        
        filteredProducts.forEach(product => {
            const status = getExpiryStatus(product.expiry);
            const isLowStock = Number(product.quantity || 0) < LOW_STOCK_LIMIT;
            
            const card = document.createElement('div');
            card.className = 'bg-white rounded-2xl shadow-md border border-bakery-100 overflow-hidden hover:shadow-lg transition-shadow flex flex-col group';
            
            const defaultImg = "https://placehold.co/400x300/f8ece5/b45a3c?text=Sin+Foto";
            const imgSrc = product.image || defaultImg;
            
            card.innerHTML = `
                <div class="relative h-48 overflow-hidden bg-bakery-50">
                    <img src="${imgSrc}" alt="${product.name}" onerror="this.onerror=null;this.src='474463016_1106437627846496_8776457947302711695_n.jpg'" class="w-full h-full object-contain p-2 group-hover:scale-105 transition-transform duration-300">
                    <div class="absolute top-3 right-3 px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm ${status.class}">
                        ${status.text}
                    </div>
                </div>
                <div class="p-5 flex-grow flex flex-col">
                    <h3 class="text-lg font-bold text-bakery-900 mb-1">${product.name}</h3>
                    <p class="text-xs font-medium text-bakery-500 mb-2">${product.category || 'Panadería'}</p>
                    <p class="text-xs text-bakery-400 mb-2"><i class="fa-regular fa-clock mr-1"></i> Agregado: ${formatCreatedAt(product.createdAt)}</p>
                    ${isLowStock ? '<p class="low-stock-alert"><i class="fa-solid fa-triangle-exclamation mr-1"></i> Stock bajo</p>' : ''}
                    
                    <div class="mt-auto space-y-3 pt-4">
                        <div class="flex justify-between items-center text-sm">
                            <span class="text-bakery-500"><i class="fa-solid fa-cubes mr-1"></i> Stock:</span>
                            <div class="flex items-center gap-2">
                                <button onclick="changeStock('${product.id}', -1)" title="Disminuir stock" class="stock-button">−</button>
                                <span class="font-semibold text-bakery-800 text-base min-w-6 text-center">${product.quantity}</span>
                                <button onclick="changeStock('${product.id}', 1)" title="Aumentar stock" class="stock-button">+</button>
                            </div>
                        </div>
                        <div class="flex justify-between items-center text-sm pb-4 border-b border-bakery-100">
                            <span class="text-bakery-500"><i class="fa-regular fa-calendar-xmark mr-1"></i> Vence:</span>
                            <span class="font-medium text-bakery-800">${formatDate(product.expiry)}</span>
                        </div>
                        <div class="flex gap-2">
                            <button onclick="editProduct('${product.id}')" title="Editar producto" class="flex-1 text-bakery-700 hover:text-bakery-800 bg-bakery-50 hover:bg-bakery-100 py-2 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2">
                                <i class="fa-solid fa-pencil"></i> Editar
                            </button>
                            <button onclick="deleteProduct('${product.id}')" title="Eliminar producto" class="flex-1 text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 py-2 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2">
                                <i class="fa-solid fa-trash-can"></i> Eliminar
                            </button>
                        </div>
                    </div>
                </div>
            `;
            inventoryGrid.appendChild(card);
        });
    }
}

// Handle Form Submit
async function addProduct(e) {
    e.preventDefault();
    
    const name = document.getElementById('name').value;
    const quantity = document.getElementById('quantity').value;
    const expiry = document.getElementById('expiry').value;
    const category = categoryInput.value;

    if (!name.trim() || Number(quantity) < 0) {
        showToast("Revisa el nombre y la cantidad", "error");
        return;
    }
    if (!editingProductId && expiry < getTodayString()) {
        showToast("La fecha de vencimiento no puede estar en el pasado", "error");
        return;
    }
    
    const productData = {
        name: name.trim(),
        quantity: parseInt(quantity),
        expiry,
        category,
        image: selectedImageBase64,
        createdAt: new Date().toISOString()
    };

    try {
        if (editingProductId) {
        const product = products.find(item => item.id === editingProductId);
        if (!product) return;
        await saveProduct({ ...product, ...productData, createdAt: product.createdAt }, 'PUT');
        showToast("Producto actualizado exitosamente", "success");
        } else {
            await saveProduct({ ...productData, id: Date.now().toString() });
            showToast("Producto agregado exitosamente", "success");
        }
    } catch (error) {
        showToast(error.message, 'error');
        return;
    }

    // Reset Form
    form.reset();
    selectedImageBase64 = null;
    imagePreview.classList.add('hidden');
    imagePreview.src = "";
    uploadIcon.classList.remove('hidden');
    fileNameDisplay.textContent = "Sube un archivo";
    editingProductId = null;
    submitButton.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Guardar en Stock';
    cancelButton.classList.add('hidden');
    formTitle.innerHTML = '<i class="fa-solid fa-plus-circle text-bakery-500"></i> Nuevo Producto';
}

// Load a product into the form for editing
window.editProduct = function(id) {
    const product = products.find(item => item.id === id);
    if (!product) return;

    editingProductId = id;
    document.getElementById('name').value = product.name;
    document.getElementById('quantity').value = product.quantity;
    document.getElementById('expiry').value = product.expiry;
    categoryInput.value = product.category || 'Panadería';
    selectedImageBase64 = product.image || null;

    if (selectedImageBase64) {
        imagePreview.src = selectedImageBase64;
        imagePreview.classList.remove('hidden');
        uploadIcon.classList.add('hidden');
        fileNameDisplay.textContent = "Imagen actual";
    }

    submitButton.innerHTML = '<i class="fa-solid fa-rotate"></i> Actualizar Producto';
    cancelButton.classList.remove('hidden');
    formTitle.innerHTML = '<i class="fa-solid fa-pencil text-bakery-500"></i> Editar Producto';
    document.getElementById('name').focus();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Delete Product
window.deleteProduct = async function(id) {
    if (!window.confirm('¿Seguro que quieres eliminar este producto?')) return;
    try {
        await removeProduct(id);
        showToast("Producto eliminado", "info");
    } catch (error) {
        showToast(error.message, 'error');
    }
}

window.changeStock = async function(id, amount) {
    const product = products.find(item => item.id === id);
    if (!product) return;
    try {
        await saveProduct({ ...product, quantity: Math.max(0, Number(product.quantity) + amount) }, 'PUT');
    } catch (error) {
        showToast(error.message, 'error');
    }
}

function cancelEdit() {
    form.reset();
    editingProductId = null;
    selectedImageBase64 = null;
    imagePreview.src = '';
    imagePreview.classList.add('hidden');
    uploadIcon.classList.remove('hidden');
    fileNameDisplay.textContent = 'Sube un archivo';
    submitButton.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Guardar en Stock';
    cancelButton.classList.add('hidden');
    formTitle.innerHTML = '<i class="fa-solid fa-plus-circle text-bakery-500"></i> Nuevo Producto';
}

// Setup Listeners
function setupEventListeners() {
    form.addEventListener('submit', addProduct);
    imageInput.addEventListener('change', handleImageUpload);
    
    searchInput.addEventListener('input', (e) => {
        renderProducts(e.target.value);
    });
    categoryFilter.addEventListener('change', () => renderProducts(searchInput.value));
    statusFilter.addEventListener('change', () => renderProducts(searchInput.value));
    cancelButton.addEventListener('click', cancelEdit);
    
    // Prevent default drag behaviors for drop zone
    const dropZone = document.getElementById('drop-zone');
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.add('bg-bakery-100', 'border-bakery-400');
        }, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, () => {
            dropZone.classList.remove('bg-bakery-100', 'border-bakery-400');
        }, false);
    });
    
    dropZone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        if(files.length > 0) {
            imageInput.files = files;
            handleImageUpload({ target: imageInput });
        }
    }, false);
}

// Custom Toast Notification (Replaces alert)
function showToast(message, type = 'success') {
    const toastContainer = document.getElementById('toast-container');
    const toast = document.createElement('div');
    
    let bgClass = type === 'success' ? 'bg-green-600' : type === 'error' ? 'bg-red-600' : 'bg-bakery-800';
    let iconClass = type === 'success' ? 'fa-check-circle' : type === 'error' ? 'fa-triangle-exclamation' : 'fa-info-circle';
    
    toast.className = `${bgClass} text-white px-6 py-3 rounded-xl shadow-lg flex items-center gap-3 toast-animate font-medium`;
    toast.innerHTML = `<i class="fa-solid ${iconClass}"></i> ${message}`;
    
    toastContainer.appendChild(toast);
    
    // Remove after 3 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.3s ease-out';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// Start the app
init();
