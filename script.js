// --- CONFIGURACIÓN DE SUPABASE ---
// !!! DEBES REEMPLAZAR ESTOS VALORES CON LOS DE TU PROYECTO SUPABASE !!!
const SUPABASE_URL = 'https://oktfuvoazevibbigafrq.supabase.co'; 
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGZ1dm9hemV2aWJiaWdhZnJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0NjAwMzgsImV4cCI6MjA4MDAzNjAzOH0._2OM_wSLfDZmAbl42O8uVV4_YcVoT7xsjZIdjJD7VDI'; 
// El nombre del bucket de Supabase Storage donde se guardarán las imágenes
const BUCKET_NAME = 'product-images'; 
// !!! NO USES ESTOS VALORES EN PRODUCCIÓN SIN CONFIGURAR AUTENTICACIÓN Y RLS !!!

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const PRODUCTS_TABLE = 'products';
const ADMIN_CODE = 'vendedor123'; 

// --- Datos Globales y Persistencia del Carrito (sigue usando localStorage) ---
let cart = JSON.parse(localStorage.getItem('cart')) || [];
let products = []; // La lista de productos ahora se carga desde Supabase

// --- Elementos del DOM ---
const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menu-toggle');
const overlay = document.getElementById('overlay');
const mainContent = document.getElementById('main-content');
const navLinks = document.querySelectorAll('.nav-link');
const cartPanel = document.getElementById('cart-panel');
const cartToggle = document.getElementById('cart-toggle');
const closeCartPanel = document.getElementById('close-cart-panel');
const cartCountSpan = document.getElementById('cart-count');
const cartTotalSpan = document.getElementById('cart-total');
const cartItemsContainer = document.getElementById('cart-items');
const checkoutModal = document.getElementById('checkout-modal');
const openCheckoutBtn = document.getElementById('open-checkout');
const closeCheckoutBtn = document.getElementById('close-checkout');
const checkoutTotalSpan = document.getElementById('checkout-total');
const paymentQrBtn = document.getElementById('payment-qr');
const paymentDeliveryBtn = document.getElementById('payment-delivery');
const qrContainer = document.getElementById('qr-code-container');
const deliveryContainer = document.getElementById('on-delivery-container');

// --- Elementos de Admin/Gestión de Productos ---
const adminModal = document.getElementById('admin-modal');
const openAdminPanelBtn = document.getElementById('open-admin-panel');
const closeAdminModalBtn = document.getElementById('close-admin-modal');
const productForm = document.getElementById('product-form');
const adminProductList = document.getElementById('admin-product-list');
const submitProductBtn = document.getElementById('submit-product-btn');

// CAMPOS DE INPUT
const productImageFile = document.getElementById('product-image-file'); // Input de tipo file
const productImageURLCurrent = document.getElementById('product-image-url-current'); 
const imageFileInfo = document.getElementById('image-file-info'); // Mensaje de info
const currentImagePreview = document.getElementById('current-image-preview');
const imagePreviewImg = document.getElementById('image-preview-img');


// --- Funciones de Utilidad y UI ---

const showSection = (id) => {
    // Manejo de navegación SPA
    document.querySelectorAll('.content-section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(id).classList.add('active');

    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${id}`) {
            link.classList.add('active');
        }
    });

    if (window.innerWidth < 768) {
        sidebar.classList.remove('open');
        overlay.style.display = 'none';
    }
    cartPanel.classList.remove('open');
};

const handleHashChange = () => {
    const hash = window.location.hash.substring(1) || 'inicio';
    showSection(hash);
};

const openModal = (modal) => {
    modal.classList.add('open');
};

const closeModal = (modal) => {
    modal.classList.remove('open');
};

// **INICIO: Función para mostrar notificaciones TOAST (mejora de UX)**
const notificationToast = document.getElementById('notification-toast');
const showToast = (message, type = 'info') => {
    notificationToast.textContent = message;
    notificationToast.className = 'show ' + type;
    
    // Ocultar después de 3 segundos
    setTimeout(() => {
        notificationToast.className = notificationToast.className.replace("show", "");
        notificationToast.classList.remove(type);
    }, 3000);
}
// **FIN: Función para mostrar notificaciones TOAST**


// 1. Persistencia de Carrito (Sigue usando localStorage)
const saveCart = () => {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartDisplay();
};

const updateCartDisplay = () => {
    // Actualiza la visualización del carrito
    cartItemsContainer.innerHTML = '';
    let total = 0;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<p class="empty-cart-text">Tu carrito está vacío.</p>';
        cartTotalSpan.textContent = '0.00';
        cartCountSpan.textContent = '0';
        openCheckoutBtn.disabled = true;
        return;
    }

    cart.forEach(item => {
        const itemTotal = item.price * item.quantity;
        total += itemTotal;

        const itemEl = document.createElement('div');
        itemEl.classList.add('cart-item');
        itemEl.innerHTML = `
            <img src="${item.image}" alt="${item.name}" class="cart-item-image" onerror="this.onerror=null;this.src='https://placehold.co/60x60/cccccc/333333?text=N%2FA'">
            <div class="cart-item-info">
                <div class="cart-item-name">${item.name}</div>
                <div class="cart-item-price">${item.quantity} x ${item.price.toFixed(2)} BOB = ${itemTotal.toFixed(2)} BOB</div>
            </div>
            <button class="remove-item-btn" data-id="${item.id}">&times;</button>
        `;
        cartItemsContainer.appendChild(itemEl);
    });

    cartTotalSpan.textContent = total.toFixed(2);
    cartCountSpan.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
    openCheckoutBtn.disabled = false;
};

const addToCart = (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) {
        console.error("Producto no encontrado:", productId);
        return;
    }

    const cartItem = cart.find(item => item.id === productId);

    if (cartItem) {
        cartItem.quantity += 1;
    } else {
        // Aseguramos que el precio sea numérico antes de añadir
        const price = typeof product.price === 'string' ? parseFloat(product.price) : product.price;

        cart.push({
            id: product.id,
            name: product.name,
            price: price, 
            image: product.image,
            quantity: 1
        });
    }

    saveCart();
    cartPanel.classList.add('open'); 
};

const removeFromCart = (productId) => {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
};

// --- FUNCIÓN CENTRAL DE RENDERIZADO DE PRODUCTOS ---
const renderProducts = (productList) => {
    const catalogueContainer = document.getElementById('product-list');
    const destacadosContainer = document.getElementById('destacados-container');
    const adminProductListContainer = document.getElementById('admin-product-list');

    catalogueContainer.innerHTML = '';
    destacadosContainer.innerHTML = '';
    adminProductListContainer.innerHTML = '';

    if (productList.length === 0) {
        const message = '<p class="loading-text">No hay productos en el catálogo. Usa la gestión de productos para agregar algunos.</p>';
        catalogueContainer.innerHTML = message;
        destacadosContainer.innerHTML = message;
        adminProductListContainer.innerHTML = message;
        return;
    }

    // Ordenar por el más reciente (created_at en Supabase) para destacados
    productList.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

    productList.forEach((product, index) => {
        const productId = product.id.toString(); 
        const price = parseFloat(product.price).toFixed(2);

        const productCardHtml = `
            <div class="product-card">
                <div class="product-image-wrapper">
                    <img src="${product.image}" alt="${product.name}" class="product-image" onerror="this.onerror=null;this.src='https://placehold.co/300x200/ffb6c1/333333?text=JIMELIA+N%2FA'">
                </div>
                <div class="product-info">
                    <div class="product-name">${product.name}</div>
                    <div class="product-detail">${product.detail}</div>
                    <div class="product-price">${price} BOB</div>
                    <button class="btn-primary add-to-cart-btn" data-id="${productId}">Añadir al Carrito</button>
                </div>
            </div>
        `;
        catalogueContainer.insertAdjacentHTML('beforeend', productCardHtml);

        // Renderizado para Destacados (los 3 más recientes)
        if (index < 3) {
            destacadosContainer.insertAdjacentHTML('beforeend', productCardHtml);
        }

        // Renderizado para la gestión de productos del vendedor
        const adminItem = document.createElement('div');
        adminItem.classList.add('admin-product-item');
        adminItem.innerHTML = `
            <div class="admin-product-info">
                <img src="${product.image}" alt="${product.name}" onerror="this.onerror=null;this.src='https://placehold.co/50x50/ffb6c1/333333?text=N/A'">
                <div class="name-and-price">
                    <span class="name">${product.name}</span>
                    <span class="price">${price} BOB</span>
                </div>
            </div>
            <div class="admin-actions">
                <button class="btn-secondary edit-product-btn" data-id="${productId}">Editar</button>
                <button class="btn-secondary delete-product-btn" data-id="${productId}">Eliminar</button>
            </div>
        `;
        adminProductListContainer.appendChild(adminItem);
    });
};


// --- CONEXIÓN Y GESTIÓN DE SUPABASE (CRUD) ---

/**
 * Carga inicial de productos y establece un listener en tiempo real.
 */
const loadProducts = async () => {
    console.log("Cargando productos desde Supabase...");
    const { data, error } = await supabase
        .from(PRODUCTS_TABLE)
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Error al cargar productos:', error.message);
        document.getElementById('product-list').innerHTML = `<p class="error-text">Error al cargar productos: ${error.message}</p>`;
        return;
    }

    products = data;
    renderProducts(products);
    
    // Inicia el listener de tiempo real para la tienda y el admin
    subscribeToChanges();
};

/**
 * Listener en tiempo real para mantener la UI sincronizada.
 */
const subscribeToChanges = () => {
    supabase
        .channel('products_changes')
        .on('postgres_changes', { event: '*', schema: 'public', table: PRODUCTS_TABLE }, (payload) => {
            console.log('Cambio en Supabase detectado:', payload.eventType, payload.new?.name || payload.old?.name);
            
            // Recargar toda la lista de productos para simplicidad
            loadProducts(); 
        })
        .subscribe();
}

/**
 * Sube una imagen a Supabase Storage y retorna la URL pública.
 * @param {File} file El archivo de imagen a subir.
 * @param {string} productId El ID del producto (o un UUID temporal) para el nombre del archivo.
 * @returns {string} La URL pública de la imagen.
 */
const uploadImage = async (file, productId) => {
    // Crear un path único en el storage (ej: "123456-timestamp.jpg")
    const fileExtension = file.name.split('.').pop();
    const filePath = `${productId}-${Date.now()}.${fileExtension}`;
    
    // Subir el archivo
    const { data: uploadData, error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(filePath, file, {
            cacheControl: '3600',
            upsert: true // Permite reemplazar si el archivo ya existe
        });

    if (uploadError) {
        console.error('Error al subir imagen:', uploadError);
        throw new Error(`Error al subir imagen: ${uploadError.message}`);
    }

    // OBTENER LA URL PÚBLICA (CRÍTICO para que las imágenes se muestren)
    const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(filePath);

    if (!publicUrlData.publicUrl) {
        throw new Error("No se pudo obtener la URL pública de la imagen.");
    }
    
    return publicUrlData.publicUrl;
};

/**
 * Elimina un archivo de Supabase Storage usando su URL pública.
 * @param {string} imageUrl La URL pública completa de la imagen a eliminar.
 */
const deleteImage = async (imageUrl) => {
    // La URL es: [SUPABASE_URL]/storage/v1/object/public/[BUCKET_NAME]/[filePath]
    const pathSegments = imageUrl.split('/');
    const bucketIndex = pathSegments.indexOf(BUCKET_NAME);
    
    if (bucketIndex === -1 || pathSegments.length <= bucketIndex + 1) {
        console.log("URL de imagen no es de Supabase/Bucket para eliminar:", imageUrl);
        return;
    }
    
    // El 'filePath' es todo lo que sigue después de /public/BUCKET_NAME/
    const filePathToDelete = pathSegments.slice(bucketIndex + 1).join('/');

    console.log(`Intentando eliminar archivo: ${filePathToDelete} del bucket ${BUCKET_NAME}`);
    
    const { data, error } = await supabase.storage
        .from(BUCKET_NAME)
        .remove([filePathToDelete]);

    if (error) {
        console.error('Error al eliminar archivo de almacenamiento:', error.message);
    } else {
        console.log('Archivo de imagen eliminado con éxito:', filePathToDelete);
    }
};


const handleEditProduct = (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    // Llenar el formulario
    document.getElementById('product-id').value = product.id;
    document.getElementById('product-name').value = product.name;
    document.getElementById('product-price').value = product.price;
    document.getElementById('product-detail').value = product.detail;
    
    // Configurar la previsualización de la imagen actual
    productImageURLCurrent.value = product.image; // Guarda la URL para referencia
    imagePreviewImg.src = product.image;
    currentImagePreview.style.display = 'block'; 
    imageFileInfo.textContent = '¡IMPORTANTE! Necesitas seleccionar la imagen nuevamente para guardar los cambios.';
    
    submitProductBtn.textContent = 'Guardar Cambios';
    openModal(adminModal);
};


// **Función para eliminar producto (CORREGIDA con deleteImage)**
const handleDeleteProduct = async (productId) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    if (!window.confirm(`¿Estás seguro de que quieres eliminar "${product.name}"? Esta acción es irreversible y eliminará la imagen del servidor.`)) {
        return;
    }

    try {
        // 1. Eliminar la imagen del Storage de Supabase
        if (product.image && product.image.includes(SUPABASE_URL) && product.image.includes(BUCKET_NAME)) {
            await deleteImage(product.image);
        }

        // 2. Eliminar la fila de la base de datos
        const { error } = await supabase
            .from(PRODUCTS_TABLE)
            .delete()
            .eq('id', productId);
            
        if (error) throw error;
        
        showToast(`Producto "${product.name}" eliminado con éxito.`, 'success');
        
    } catch (error) {
        console.error("Error al eliminar producto:", error);
        showToast(`Ocurrió un error al eliminar el producto: ${error.message}`, 'error');
    }
};


// --- Manejo de Eventos ---

// Event Listener para añadir/editar producto
productForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const productId = document.getElementById('product-id').value || uuidv4();
    const name = document.getElementById('product-name').value;
    const price = parseFloat(document.getElementById('product-price').value);
    const detail = document.getElementById('product-detail').value;
    const imageFile = productImageFile.files[0];
    const isEditing = !!document.getElementById('product-id').value;

    // **Validaciones con showToast**
    if (isNaN(price)) {
        showToast("El precio debe ser un número válido.", 'error');
        return;
    }
    // VALIDACIÓN: Siempre requiere un archivo adjunto
    if (!imageFile) {
        showToast(isEditing ? "Para editar un producto, debes seleccionar el archivo de imagen nuevamente." : "Debes subir una imagen para el nuevo producto.", 'error');
        return;
    }
    
    submitProductBtn.textContent = isEditing ? 'Guardando...' : 'Añadiendo...';
    submitProductBtn.disabled = true;

    try {
        // 1. Subir la imagen (se sube siempre una nueva)
        const finalImageUrl = await uploadImage(imageFile, productId);

        // 2. Preparar datos para la base de datos
        const productData = { name, price, detail, image: finalImageUrl };

        if (isEditing) {
            // Actualizar
            const { error } = await supabase
                .from(PRODUCTS_TABLE)
                .update(productData)
                .eq('id', productId);
            if (error) throw error;
            showToast(`Producto "${name}" editado con éxito.`, 'success'); // Reemplazo de alert()
        } else {
            // Insertar
            const { error } = await supabase
                .from(PRODUCTS_TABLE)
                .insert([{ ...productData, id: productId }]);
            if (error) throw error;
            showToast(`Producto "${name}" añadido con éxito.`, 'success'); // Reemplazo de alert()
        }

        // 3. Resetear formulario y UI
        productForm.reset();
        document.getElementById('product-id').value = '';
        productImageURLCurrent.value = ''; // Limpiar el valor oculto
        currentImagePreview.style.display = 'none';
        imageFileInfo.textContent = 'Sube la imagen (JPG/PNG)';
        submitProductBtn.textContent = 'Añadir Producto';

    } catch (error) {
        console.error("Error en la gestión de productos:", error);
        showToast(`Ocurrió un error al ${isEditing ? 'editar' : 'añadir'} el producto: ${error.message}`, 'error'); // Reemplazo de alert()
    } finally {
        submitProductBtn.disabled = false;
    }
});


// ... (El resto de Event Listeners)

document.addEventListener('DOMContentLoaded', () => {
    
    // Iniciar conexión y carga de productos desde Supabase
    if (SUPABASE_URL === 'https://oktfuvoazevibbigafrq.supabase.co' || SUPABASE_ANON_KEY === 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9rdGZ1dm9hemV2aWJiaWdhZnJxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ0NjAwMzgsImV4cCI6MjA4MDAzNjAzOH0._2OM_wSLfDZmAbl42O8uVV4_YcVoT7xsjZIdjJD7VDI') {
        showToast("🚨 ¡ADVERTENCIA! Usa tus propias credenciales de Supabase.", 'error');
    }
    
    loadProducts();
    handleHashChange(); // Carga la sección inicial

    // Event Listeners para la navegación
    window.addEventListener('hashchange', handleHashChange);
    menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        overlay.style.display = sidebar.classList.contains('open') ? 'block' : 'none';
    });
    overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.style.display = 'none';
    });

    // Event Listeners para el Carrito
    cartToggle.addEventListener('click', () => {
        cartPanel.classList.toggle('open');
    });
    closeCartPanel.addEventListener('click', () => {
        cartPanel.classList.remove('open');
    });
    
    // Delegación de eventos para añadir/remover (usa mainContent para el catálogo)
    mainContent.addEventListener('click', (e) => {
        const btn = e.target.closest('.add-to-cart-btn');
        if (btn) {
            const productId = btn.dataset.id;
            addToCart(productId);
        }
    });
    cartItemsContainer.addEventListener('click', (e) => {
        const btn = e.target.closest('.remove-item-btn');
        if (btn) {
            const productId = btn.dataset.id;
            removeFromCart(productId);
        }
    });

    // Event Listeners para Checkout
    openCheckoutBtn.addEventListener('click', () => {
        if (cart.length === 0) return;
        checkoutTotalSpan.textContent = cartTotalSpan.textContent;
        openModal(checkoutModal);
    });
    closeCheckoutBtn.addEventListener('click', () => {
        closeModal(checkoutModal);
    });
    paymentQrBtn.addEventListener('click', () => {
        qrContainer.style.display = 'block';
        deliveryContainer.style.display = 'none';
        generateWhatsAppMessage('Pago QR');
    });
    paymentDeliveryBtn.addEventListener('click', () => {
        qrContainer.style.display = 'none';
        deliveryContainer.style.display = 'block';
        generateWhatsAppMessage('Pago Contra Entrega');
    });

    // Event Listeners para Admin/Gestión de Productos
    openAdminPanelBtn.addEventListener('click', () => {
        const code = prompt('Ingresa el código de acceso de vendedor:'); 
        if (code === ADMIN_CODE) {
            openModal(adminModal);
            productForm.reset();
            document.getElementById('product-id').value = '';
            productImageURLCurrent.value = ''; // Limpiar el valor oculto
            currentImagePreview.style.display = 'none';
            imageFileInfo.textContent = 'Sube la imagen (JPG/PNG)'; // Restaurar mensaje
            submitProductBtn.textContent = 'Añadir Producto';
        } else if (code) {
            showToast('Código incorrecto.', 'error'); // Reemplazo de alert()
        }
    });
    closeAdminModalBtn.addEventListener('click', () => closeModal(adminModal));
    
    // Delegación de eventos para botones de Editar/Eliminar en el Admin
    adminProductList.addEventListener('click', (e) => {
        const editBtn = e.target.closest('.edit-product-btn');
        if (editBtn) {
            handleEditProduct(editBtn.dataset.id);
            return;
        }

        const deleteBtn = e.target.closest('.delete-product-btn');
        if (deleteBtn) {
            handleDeleteProduct(deleteBtn.dataset.id);
            return;
        }
    });

    // Previsualización de imagen al seleccionar archivo
    productImageFile.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                imagePreviewImg.src = e.target.result;
                currentImagePreview.style.display = 'block';
                imageFileInfo.textContent = `Archivo seleccionado: ${file.name}`;
            }
            reader.readAsDataURL(file);
        } else {
            imageFileInfo.textContent = 'Sube la imagen (JPG/PNG)';
            currentImagePreview.style.display = 'none';
        }
    });
});

// --- Funciones para el Mensaje de WhatsApp (sigue usando showToast) ---

const generateWhatsAppMessage = (paymentMethod) => {
    const name = document.getElementById('client-name').value;
    const address = document.getElementById('client-address').value;
    const phone = document.getElementById('client-phone').value;
    const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(2);

    if (!name || !address || !phone) {
        showToast('Por favor, completa todos tus datos (Nombre, Dirección, WhatsApp) antes de confirmar.', 'error');
        return;
    }

    let message = `¡HOLA! Soy ${name} y quiero hacer un pedido:\n\n`;
    message += '--- DETALLE DEL PEDIDO ---\n';
    cart.forEach(item => {
        message += `${item.quantity} x ${item.name} (${item.price.toFixed(2)} BOB)\n`;
    });
    message += `\n*TOTAL: ${total} BOB*\n`;
    message += `*Método de Pago: ${paymentMethod}*\n\n`;
    message += '--- DATOS DE ENTREGA ---\n';
    message += `*Nombre:* ${name}\n`;
    message += `*Dirección:* ${address}\n`;
    message += `*WhatsApp (Contacto):* ${phone}\n\n`;
    message += '¡Espero tu confirmación!';

    // Abre WhatsApp con el mensaje pre-llenado
    const whatsappUrl = `https://wa.me/59170002000?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank');

    // Después de abrir WhatsApp, se asume que la compra se inicia y se vacía el carrito.
    cart = [];
    saveCart();
    closeModal(checkoutModal);
    showToast('¡Pedido iniciado! Abre WhatsApp para finalizar la compra.', 'success');
};