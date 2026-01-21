// ============================================
// S7 Hardware Store - JavaScript
// ============================================

// Admin Credentials (hardcoded)
const ADMIN_CREDENTIALS = {
    phone: '7696393971',
    password: 'S@7'
};

// WhatsApp Number
const WHATSAPP_NUMBER = '917696393971';

// Currency
const CURRENCY = 'TSh';

// Default Categories (empty - admin adds categories)
const defaultCategories = [];

// Product Data (empty - admin adds products)
let products = JSON.parse(localStorage.getItem('s7_products')) || [];

// Default Ads Data (empty - admin adds ads)
const defaultAds = [];

// State
let cart = JSON.parse(localStorage.getItem('s7_cart')) || [];
let orders = JSON.parse(localStorage.getItem('s7_orders')) || [];
let users = JSON.parse(localStorage.getItem('s7_users')) || [];
let ads = JSON.parse(localStorage.getItem('s7_ads')) || defaultAds;
let categories = JSON.parse(localStorage.getItem('s7_categories')) || defaultCategories;
let reviews = JSON.parse(localStorage.getItem('s7_reviews')) || [];
let visitors = JSON.parse(localStorage.getItem('s7_visitors')) || { total: 0, unique: 0 };
let currentUser = JSON.parse(sessionStorage.getItem('s7_current_user')) || null;
let currentReceipt = null;
let checkoutDetails = null;
let currentSlide = 0;
let slideInterval = null;
let searchQuery = '';

// Track visitor on page load
function trackVisitor() {
    const visitorId = sessionStorage.getItem('visitorId') || Date.now().toString() + Math.random().toString(36).substring(2);
    if (!sessionStorage.getItem('visitorId')) {
        sessionStorage.setItem('visitorId', visitorId);
        visitors.total = (visitors.total || 0) + 1;
        visitors.unique = (visitors.unique || 0) + 1;
    } else {
        visitors.total = (visitors.total || 0) + 1;
    }
    localStorage.setItem('s7_visitors', JSON.stringify(visitors));
}

// ============================================
// Utility Functions
// ============================================

function formatPrice(price) {
    return `${CURRENCY} ${price.toLocaleString()}`;
}

function calculateDiscountedPrice(price, discount) {
    if (!discount || discount <= 0) return price;
    return Math.round(price * (1 - discount / 100));
}

function saveProducts() {
    localStorage.setItem('s7_products', JSON.stringify(products));
}

function saveCategories() {
    localStorage.setItem('s7_categories', JSON.stringify(categories));
}

// ============================================
// Initialization
// ============================================

document.addEventListener('DOMContentLoaded', function() {
    // Track visitor
    trackVisitor();
    
    // Initialize products on the main page
    if (document.getElementById('productsGrid')) {
        renderProducts('all');
        updateCartUI();
        updateAuthUI();
        initSlideshow();
        renderCategoryFilters();
    }
});

// ============================================
// Search Functions
// ============================================

function handleSearch(query) {
    searchQuery = query.toLowerCase().trim();
    renderProducts('all');
}

function handleAdminSearch(query) {
    const searchTerm = query.toLowerCase().trim();
    renderProductsTable(searchTerm);
}

function handleOrderSearch(query) {
    const searchTerm = query.toLowerCase().trim();
    renderOrdersTable(searchTerm);
}

// ============================================
// Category Functions
// ============================================

function renderCategoryFilters() {
    const filterContainer = document.querySelector('.products-filter');
    if (!filterContainer) return;

    filterContainer.innerHTML = `
        <button class="filter-btn active" onclick="filterProducts('all')">All</button>
        ${categories.map(cat => `
            <button class="filter-btn" onclick="filterProducts('${cat.id}')">${cat.name}</button>
        `).join('')}
    `;
}

function getCategoryName(categoryId) {
    const cat = categories.find(c => c.id === categoryId);
    return cat ? cat.name : categoryId;
}

function getCategoryEmoji(categoryId) {
    const cat = categories.find(c => c.id === categoryId);
    return cat ? cat.emoji : '📦';
}

// ============================================
// Slideshow Functions
// ============================================

function initSlideshow() {
    renderSlideshow();
    startSlideshow();
}

function renderSlideshow() {
    const slideshow = document.getElementById('heroSlideshow');
    const indicators = document.getElementById('slideshowIndicators');
    const adsBanner = document.querySelector('.ads-banner');
    
    if (!slideshow || !indicators) return;
    
    // Hide slideshow if no ads
    if (ads.length === 0) {
        if (adsBanner) adsBanner.style.display = 'none';
        return;
    }
    
    if (adsBanner) adsBanner.style.display = 'block';
    
    // Render slides - full image background with text overlay
    slideshow.innerHTML = ads.map((ad, index) => {
        if (ad.image) {
            return `
                <div class="slide ${index === 0 ? 'active' : ''}" style="background-image: url('${ad.image}'); background-size: cover; background-position: center; background-repeat: no-repeat; image-rendering: -webkit-optimize-contrast; image-rendering: crisp-edges; image-rendering: high-quality;">
                    <div class="slide-content">
                        <span class="slide-badge">${ad.badge}</span>
                        <h3>${ad.title}</h3>
                        <p>${ad.subtitle}</p>
                    </div>
                </div>
            `;
        } else {
            return `
                <div class="slide ${index === 0 ? 'active' : ''}" style="background: ${ad.background};">
                    <div class="slide-content">
                        <span class="slide-badge">${ad.badge}</span>
                        <h3>${ad.title}</h3>
                        <p>${ad.subtitle}</p>
                    </div>
                </div>
            `;
        }
    }).join('');
    
    indicators.innerHTML = ads.map((_, index) => `
        <div class="indicator ${index === 0 ? 'active' : ''}" onclick="goToSlide(${index})"></div>
    `).join('');
}

function startSlideshow() {
    if (slideInterval) clearInterval(slideInterval);
    slideInterval = setInterval(() => {
        nextSlide();
    }, 5000);
}

function nextSlide() {
    currentSlide = (currentSlide + 1) % ads.length;
    updateSlideshow();
}

function goToSlide(index) {
    currentSlide = index;
    updateSlideshow();
    startSlideshow();
}

function updateSlideshow() {
    const slides = document.querySelectorAll('.slide');
    const indicators = document.querySelectorAll('.indicator');
    
    slides.forEach((slide, index) => {
        slide.classList.toggle('active', index === currentSlide);
    });
    
    indicators.forEach((indicator, index) => {
        indicator.classList.toggle('active', index === currentSlide);
    });
}

// ============================================
// Product Functions
// ============================================

function renderProducts(category) {
    const grid = document.getElementById('productsGrid');
    if (!grid) return;

    // Show empty state if no products
    if (products.length === 0) {
        grid.innerHTML = `
            <div class="no-results">
                <div class="no-results-icon">📦</div>
                <h3>No products available</h3>
                <p>Products will appear here once added by admin</p>
            </div>
        `;
        return;
    }

    let filteredProducts = category === 'all' 
        ? products 
        : products.filter(p => p.category === category);

    // Apply search filter
    if (searchQuery) {
        filteredProducts = filteredProducts.filter(p => 
            p.name.toLowerCase().includes(searchQuery) ||
            p.description?.toLowerCase().includes(searchQuery) ||
            p.brand?.toLowerCase().includes(searchQuery) ||
            getCategoryName(p.category).toLowerCase().includes(searchQuery)
        );
    }

    if (filteredProducts.length === 0) {
        grid.innerHTML = `
            <div class="no-results">
                <div class="no-results-icon">🔍</div>
                <h3>No products found</h3>
                <p>Try a different search term or category</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = filteredProducts.map(product => {
        const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
        const hasDiscount = product.discount && product.discount > 0;
        const productImage = product.image || '';
        
        return `
        <div class="product-card" data-category="${product.category}" onclick="openProductDetail(${product.id})">
            <div class="product-image" ${productImage ? `style="background-image: url('${productImage}'); background-size: cover; background-position: center;"` : ''}>
                ${!productImage ? getCategoryEmoji(product.category) : ''}
                ${hasDiscount ? `<span class="product-badge discount-badge">-${product.discount}%</span>` : ''}
                ${product.stock < 10 && product.stock > 0 ? '<span class="product-badge stock-badge">Low Stock</span>' : ''}
                ${product.stock === 0 ? '<span class="product-badge out-badge">Out of Stock</span>' : ''}
            </div>
            <div class="product-info">
                <span class="product-category">${getCategoryName(product.category)}</span>
                <h3 class="product-name">${product.name}</h3>
                ${product.brand ? `<span class="product-brand">${product.brand}</span>` : ''}
                <p class="product-description">${product.description || ''}</p>
                ${product.weight ? `<span class="product-spec">📦 ${product.weight}</span>` : ''}
                <div class="product-footer">
                    <div class="product-price-wrapper">
                        ${hasDiscount ? `<span class="product-price-original">${formatPrice(product.price)}</span>` : ''}
                        <span class="product-price ${hasDiscount ? 'discounted' : ''}">${formatPrice(discountedPrice)}</span>
                    </div>
                    <button class="add-to-cart" onclick="event.stopPropagation(); addToCart(${product.id})" ${product.stock === 0 ? 'disabled' : ''}>
                        ${product.stock === 0 ? 'Out of Stock' : 'Add to Cart'}
                    </button>
                </div>
            </div>
        </div>
    `}).join('');
}

function filterProducts(category) {
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.textContent.toLowerCase().replace(' ', '-') === category || 
            (category === 'all' && btn.textContent.toLowerCase() === 'all')) {
            btn.classList.add('active');
        }
    });

    renderProducts(category);
    document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' });
}

// ============================================
// Cart Functions
// ============================================

function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product || product.stock === 0) return;

    const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
    const existingItem = cart.find(item => item.id === productId);
    
    if (existingItem) {
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
        }
    } else {
        cart.push({
            id: product.id,
            name: product.name,
            price: discountedPrice,
            originalPrice: product.price,
            discount: product.discount || 0,
            image: product.image || '',
            quantity: 1
        });
    }

    saveCart();
    updateCartUI();
    
    const cartBtn = document.querySelector('.cart-btn');
    cartBtn?.classList.add('pulse');
    setTimeout(() => cartBtn?.classList.remove('pulse'), 300);
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    saveCart();
    updateCartUI();
}

function updateQuantity(productId, change) {
    const item = cart.find(i => i.id === productId);
    const product = products.find(p => p.id === productId);
    
    if (!item || !product) return;

    const newQuantity = item.quantity + change;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
    } else if (newQuantity <= product.stock) {
        item.quantity = newQuantity;
        saveCart();
        updateCartUI();
    }
}

function saveCart() {
    localStorage.setItem('s7_cart', JSON.stringify(cart));
}

function updateCartUI() {
    const cartCount = document.getElementById('cartCount');
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    if (cartCount) {
        cartCount.textContent = totalItems;
    }

    const cartItems = document.getElementById('cartItems');
    if (cartItems) {
        if (cart.length === 0) {
            cartItems.innerHTML = `
                <div class="empty-cart">
                    <svg viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1">
                        <circle cx="9" cy="21" r="1"></circle>
                        <circle cx="20" cy="21" r="1"></circle>
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path>
                    </svg>
                    <p>Your cart is empty</p>
                </div>
            `;
        } else {
            cartItems.innerHTML = cart.map(item => `
                <div class="cart-item">
                    <div class="cart-item-image" ${item.image ? `style="background-image: url('${item.image}'); background-size: cover;"` : ''}>
                        ${!item.image ? '📦' : ''}
                    </div>
                    <div class="cart-item-details">
                        <div class="cart-item-name">${item.name}</div>
                        <div class="cart-item-price">${formatPrice(item.price)}</div>
                        <div class="cart-item-controls">
                            <button class="quantity-btn" onclick="updateQuantity(${item.id}, -1)">−</button>
                            <span class="quantity-display">${item.quantity}</span>
                            <button class="quantity-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                            <button class="remove-item" onclick="removeFromCart(${item.id})">🗑️</button>
                        </div>
                    </div>
                </div>
            `).join('');
        }
    }

    const cartTotal = document.getElementById('cartTotal');
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    if (cartTotal) {
        cartTotal.textContent = formatPrice(total);
    }

    const checkoutBtn = document.getElementById('checkoutBtn');
    if (checkoutBtn) {
        checkoutBtn.disabled = cart.length === 0;
    }
}

function toggleCart() {
    const sidebar = document.getElementById('cartSidebar');
    const overlay = document.getElementById('cartOverlay');
    
    sidebar?.classList.toggle('active');
    overlay?.classList.toggle('active');
    document.body.style.overflow = sidebar?.classList.contains('active') ? 'hidden' : '';
}

// ============================================
// Product Detail Functions
// ============================================

function openProductDetail(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
    const hasDiscount = product.discount && product.discount > 0;
    
    document.getElementById('detailImage').style.backgroundImage = product.image ? `url('${product.image}')` : '';
    document.getElementById('detailImage').innerHTML = product.image ? '' : `<span class="detail-emoji">${getCategoryEmoji(product.category)}</span>`;
    document.getElementById('detailCategory').textContent = getCategoryName(product.category);
    document.getElementById('detailName').textContent = product.name;
    document.getElementById('detailBrand').textContent = product.brand || '';
    document.getElementById('detailBrand').style.display = product.brand ? 'block' : 'none';
    document.getElementById('detailDescription').textContent = product.description || 'No description available.';
    
    // Specifications
    const specsContainer = document.getElementById('detailSpecs');
    let specsHTML = '';
    if (product.weight) specsHTML += `<div class="spec-item"><span class="spec-label">Weight/Size:</span> ${product.weight}</div>`;
    if (product.specifications) specsHTML += `<div class="spec-item"><span class="spec-label">Specifications:</span> ${product.specifications}</div>`;
    if (product.stock > 0) specsHTML += `<div class="spec-item"><span class="spec-label">In Stock:</span> ${product.stock} units</div>`;
    specsContainer.innerHTML = specsHTML || '<div class="spec-item">No additional specifications</div>';
    
    // Price
    const priceContainer = document.getElementById('detailPrice');
    if (hasDiscount) {
        priceContainer.innerHTML = `
            <span class="detail-price-original">${formatPrice(product.price)}</span>
            <span class="detail-price-current">${formatPrice(discountedPrice)}</span>
            <span class="detail-discount">-${product.discount}% OFF</span>
        `;
    } else {
        priceContainer.innerHTML = `<span class="detail-price-current">${formatPrice(discountedPrice)}</span>`;
    }
    
    // Add to cart button
    const addBtn = document.getElementById('detailAddBtn');
    addBtn.onclick = () => { addToCart(productId); closeProductDetail(); };
    addBtn.disabled = product.stock === 0;
    addBtn.textContent = product.stock === 0 ? 'Out of Stock' : 'Add to Cart';
    
    document.getElementById('productDetailModal')?.classList.add('active');
}

function closeProductDetail() {
    document.getElementById('productDetailModal')?.classList.remove('active');
}

// ============================================
// Checkout Functions
// ============================================

function openCheckoutModal() {
    if (cart.length === 0) return;
    
    toggleCart();
    
    if (currentUser) {
        document.getElementById('checkoutName').value = currentUser.name || '';
        document.getElementById('checkoutPhone').value = currentUser.phone || '';
        document.getElementById('checkoutAddress').value = currentUser.address || '';
        document.getElementById('checkoutNote').value = currentUser.note || '';
        document.getElementById('checkoutLoginPrompt').style.display = 'none';
    } else {
        document.getElementById('checkoutForm').reset();
        document.getElementById('checkoutLoginPrompt').style.display = 'block';
    }
    
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    document.getElementById('checkoutItemCount').textContent = `${itemCount} item(s)`;
    document.getElementById('checkoutTotal').textContent = formatPrice(total);
    
    document.getElementById('checkoutModal')?.classList.add('active');
}

function closeCheckoutModal() {
    document.getElementById('checkoutModal')?.classList.remove('active');
}

function processCheckout(event) {
    event.preventDefault();
    
    checkoutDetails = {
        name: document.getElementById('checkoutName').value.trim(),
        phone: document.getElementById('checkoutPhone').value.trim(),
        address: document.getElementById('checkoutAddress').value.trim(),
        note: document.getElementById('checkoutNote').value.trim()
    };
    
    if (!checkoutDetails.name || !checkoutDetails.phone || !checkoutDetails.address) {
        alert('Please fill in all required fields (Name, Phone, Address)');
        return;
    }
    
    closeCheckoutModal();
    
    // Generate receipt with COMPLETED status
    currentReceipt = generateReceipt(checkoutDetails);
    displayReceipt(currentReceipt);
    
    document.getElementById('receiptModal')?.classList.add('active');
}

function generateReceipt(details) {
    const receiptNumber = 'S7-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();
    const date = new Date();
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    const receipt = {
        number: receiptNumber,
        date: date.toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }),
        customer: details.name,
        phone: details.phone,
        address: details.address,
        note: details.note,
        items: cart.map(item => ({
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity
        })),
        total: total,
        status: 'completed' // Auto-complete status
    };

    orders.push(receipt);
    localStorage.setItem('s7_orders', JSON.stringify(orders));

    return receipt;
}

function displayReceipt(receipt) {
    document.getElementById('receiptNumber').textContent = receipt.number;
    document.getElementById('receiptDate').textContent = receipt.date;
    document.getElementById('receiptCustomer').textContent = receipt.customer;
    document.getElementById('receiptPhone').textContent = receipt.phone;
    document.getElementById('receiptAddress').textContent = receipt.address;
    
    document.getElementById('receiptItems').innerHTML = receipt.items.map(item => `
        <div class="receipt-item">
            <span class="receipt-item-name">${item.name}</span>
            <span class="receipt-item-qty">x${item.quantity}</span>
            <span class="receipt-item-price">${formatPrice(item.subtotal)}</span>
        </div>
    `).join('');
    
    document.getElementById('receiptTotal').textContent = formatPrice(receipt.total);
    
    const noteEl = document.getElementById('receiptNote');
    if (receipt.note) {
        noteEl.innerHTML = `<strong>Note:</strong> ${receipt.note}`;
    } else {
        noteEl.innerHTML = '';
    }
}

function completeOnWhatsApp() {
    if (!currentReceipt) return;

    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { 
        weekday: 'long',
        year: 'numeric', 
        month: 'long', 
        day: 'numeric'
    });
    const timeStr = now.toLocaleTimeString('en-US', { 
        hour: '2-digit', 
        minute: '2-digit',
        hour12: true
    });

    let message = `*S7 HARDWARE - ORDER RECEIPT*\n\n`;
    
    message += ` *RECEIPT DETAILS*\n`;
    message += `Receipt #: ${currentReceipt.number}\n`;
    message += `Date: ${dateStr}\n`;
    message += `Time: ${timeStr}\n\n`;
    
    message += ` *CUSTOMER INFORMATION*\n`;
    message += `Name: ${currentReceipt.customer}\n`;
    message += `Phone: ${currentReceipt.phone}\n`;
    message += `Address: ${currentReceipt.address}\n`;
    if (currentReceipt.note) {
        message += `Note: ${currentReceipt.note}\n`;
    }
    message += `\n`;
    
    message += `*ORDER ITEMS*\n`;
    currentReceipt.items.forEach((item, index) => {
        message += `${index + 1}. ${item.name}\n`;
        message += `   Quantity: ${item.quantity}\n`;
        message += `   Price: ${formatPrice(item.price)} each\n`;
        message += `   Subtotal: ${formatPrice(item.subtotal)}\n\n`;
    });
    
    message += `*ORDER SUMMARY*\n`;
    message += `Subtotal: ${formatPrice(currentReceipt.total)}\n`;
    message += `*TOTAL: ${formatPrice(currentReceipt.total)}*\n\n`;
    
    message += ` Customer Contact: ${currentReceipt.phone}\n`;
    message += ` Delivery Address: ${currentReceipt.address}\n\n`;
    
    message += `Thank you for your order!\n`;
    message += `Receipt #: ${currentReceipt.number}`;

    const encodedMessage = encodeURIComponent(message);
    const whatsappURL = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
    window.open(whatsappURL, '_blank');

    cart = [];
    saveCart();
    updateCartUI();
    
    closeReceiptModal();
}

function closeReceiptModal() {
    document.getElementById('receiptModal')?.classList.remove('active');
    currentReceipt = null;
    checkoutDetails = null;
}

// ============================================
// Authentication Functions
// ============================================

function updateAuthUI() {
    const authBtn = document.getElementById('authBtn');
    const authBtnMobile = document.getElementById('authBtnMobile');
    
    if (currentUser) {
        if (authBtn) {
            authBtn.textContent = currentUser.name.split(' ')[0];
            authBtn.onclick = openProfileModal;
        }
        if (authBtnMobile) {
            authBtnMobile.textContent = currentUser.name.split(' ')[0];
            authBtnMobile.onclick = () => { openProfileModal(); toggleMobileMenu(); };
        }
    } else {
        if (authBtn) {
            authBtn.textContent = 'Login';
            authBtn.onclick = openLoginModal;
        }
        if (authBtnMobile) {
            authBtnMobile.textContent = 'Login';
            authBtnMobile.onclick = () => { openLoginModal(); toggleMobileMenu(); };
        }
    }
}

function openLoginModal() {
    document.getElementById('loginModal')?.classList.add('active');
}

function closeLoginModal() {
    document.getElementById('loginModal')?.classList.remove('active');
    document.getElementById('loginForm')?.reset();
}

function showRegisterModal() {
    closeLoginModal();
    document.getElementById('registerModal')?.classList.add('active');
}

function closeRegisterModal() {
    document.getElementById('registerModal')?.classList.remove('active');
    document.getElementById('registerForm')?.reset();
}

function showLoginFromRegister() {
    closeRegisterModal();
    openLoginModal();
}

function handleLogin(event) {
    event.preventDefault();
    
    const phone = document.getElementById('loginPhone').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (phone === ADMIN_CREDENTIALS.phone && password === ADMIN_CREDENTIALS.password) {
        sessionStorage.setItem('s7_admin', 'true');
        window.location.href = 'admin.html';
        return;
    }

    const user = users.find(u => u.phone === phone && u.password === password);
    
    if (user) {
        currentUser = user;
        sessionStorage.setItem('s7_current_user', JSON.stringify(user));
        closeLoginModal();
        updateAuthUI();
        alert(`Welcome back, ${user.name}!`);
    } else {
        alert('Invalid phone number or password. Please try again or create a new account.');
    }
}

function handleRegister(event) {
    event.preventDefault();
    
    const name = document.getElementById('regName').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('regConfirmPassword').value;
    
    if (password !== confirmPassword) {
        alert('Passwords do not match!');
        return;
    }
    
    if (users.find(u => u.phone === phone)) {
        alert('An account with this phone number already exists. Please login instead.');
        return;
    }
    
    const newUser = {
        id: Date.now(),
        name: name,
        phone: phone,
        password: password,
        address: '',
        note: '',
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    localStorage.setItem('s7_users', JSON.stringify(users));
    
    currentUser = newUser;
    sessionStorage.setItem('s7_current_user', JSON.stringify(newUser));
    
    closeRegisterModal();
    updateAuthUI();
    
    alert(`Welcome to S7 Hardware, ${name}! Your account has been created.`);
}

function openProfileModal() {
    if (!currentUser) {
        openLoginModal();
        return;
    }
    
    document.getElementById('profileName').value = currentUser.name || '';
    document.getElementById('profilePhone').value = currentUser.phone || '';
    document.getElementById('profileAddress').value = currentUser.address || '';
    document.getElementById('profileNote').value = currentUser.note || '';
    document.getElementById('profileGreeting').textContent = `Hello, ${currentUser.name.split(' ')[0]}!`;
    
    document.getElementById('profileModal')?.classList.add('active');
}

function closeProfileModal() {
    document.getElementById('profileModal')?.classList.remove('active');
}

function handleProfileUpdate(event) {
    event.preventDefault();
    
    if (!currentUser) return;
    
    currentUser.name = document.getElementById('profileName').value.trim();
    currentUser.address = document.getElementById('profileAddress').value.trim();
    currentUser.note = document.getElementById('profileNote').value.trim();
    
    const userIndex = users.findIndex(u => u.id === currentUser.id);
    if (userIndex !== -1) {
        users[userIndex] = currentUser;
        localStorage.setItem('s7_users', JSON.stringify(users));
    }
    sessionStorage.setItem('s7_current_user', JSON.stringify(currentUser));
    
    updateAuthUI();
    closeProfileModal();
    
    alert('Profile updated successfully!');
}

function handleLogout() {
    currentUser = null;
    sessionStorage.removeItem('s7_current_user');
    closeProfileModal();
    updateAuthUI();
    alert('You have been logged out.');
}

function isAdminLoggedIn() {
    return sessionStorage.getItem('s7_admin') === 'true';
}

function adminLogout() {
    sessionStorage.removeItem('s7_admin');
    window.location.href = 'index.html';
}

// ============================================
// Mobile Menu
// ============================================

function toggleMobileMenu() {
    const mobileNav = document.getElementById('mobileNav');
    mobileNav?.classList.toggle('active');
}

// ============================================
// Admin Dashboard Functions
// ============================================

function initAdminDashboard() {
    updateAdminStats();
    renderProductsTable();
    renderOrdersTable();
    renderAdsManager();
    renderCategoriesManager();
    renderReviews();
    renderAlerts();
}

function updateAdminStats() {
    const totalProducts = document.getElementById('totalProducts');
    const totalOrders = document.getElementById('totalOrders');
    const totalRevenue = document.getElementById('totalRevenue');
    const lowStock = document.getElementById('lowStock');
    const totalVisitors = document.getElementById('totalVisitors');
    const totalUsers = document.getElementById('totalUsers');
    const newReviews = document.getElementById('newReviews');

    if (totalProducts) totalProducts.textContent = products.length;
    if (totalOrders) totalOrders.textContent = orders.length;
    
    if (totalRevenue) {
        const revenue = orders.reduce((sum, order) => sum + order.total, 0);
        totalRevenue.textContent = formatPrice(revenue);
    }
    
    if (lowStock) {
        const lowStockCount = products.filter(p => p.stock < 10).length;
        lowStock.textContent = lowStockCount;
    }
    
    if (totalVisitors) {
        totalVisitors.textContent = visitors.total || 0;
    }
    
    if (totalUsers) {
        totalUsers.textContent = users.length;
    }
    
    if (newReviews) {
        const unreadCount = reviews.filter(r => !r.read).length;
        newReviews.textContent = unreadCount;
    }
    
    // Update category stats
    updateCategoryStats();
    // Update pie chart
    updateCategoryChart();
}

function renderProductsTable(searchTerm = '') {
    const tbody = document.getElementById('productsTableBody');
    if (!tbody) return;

    let filteredProducts = products;
    if (searchTerm) {
        filteredProducts = products.filter(p => 
            p.name.toLowerCase().includes(searchTerm) ||
            p.brand?.toLowerCase().includes(searchTerm) ||
            getCategoryName(p.category).toLowerCase().includes(searchTerm)
        );
    }

    tbody.innerHTML = filteredProducts.map(product => {
        const discountedPrice = calculateDiscountedPrice(product.price, product.discount);
        return `
        <tr>
            <td>#${product.id}</td>
            <td>
                <div style="display: flex; align-items: center; gap: 12px;">
                    <div class="table-product-img" ${product.image ? `style="background-image: url('${product.image}')"` : ''}>
                        ${!product.image ? getCategoryEmoji(product.category) : ''}
                    </div>
                    <div>
                        <div>${product.name}</div>
                        <small style="color: var(--text-dim);">${product.brand || ''}</small>
                    </div>
                </div>
            </td>
            <td>${getCategoryName(product.category)}</td>
            <td style="font-family: 'Space Mono', monospace;">
                ${product.discount > 0 ? `<span style="text-decoration: line-through; color: var(--text-dim); font-size: 0.8rem;">${formatPrice(product.price)}</span><br>` : ''}
                ${formatPrice(discountedPrice)}
                ${product.discount > 0 ? `<span style="color: var(--success); font-size: 0.8rem;"> (-${product.discount}%)</span>` : ''}
            </td>
            <td>${product.stock}</td>
            <td>
                <span class="status-badge ${product.stock === 0 ? 'out-of-stock' : product.stock < 10 ? 'low-stock' : 'in-stock'}">
                    ${product.stock === 0 ? 'Out of Stock' : product.stock < 10 ? 'Low Stock' : 'In Stock'}
                </span>
            </td>
            <td>
                <div class="action-btns">
                    <button class="action-btn" onclick="editProduct(${product.id})" title="Edit">✏️</button>
                    <button class="action-btn delete" onclick="deleteProduct(${product.id})" title="Delete">🗑️</button>
                </div>
            </td>
        </tr>
    `}).join('');
}

function renderOrdersTable(searchTerm = '') {
    const tbody = document.getElementById('ordersTableBody');
    const emptyState = document.getElementById('emptyOrders');
    
    if (!tbody) return;

    let filteredOrders = orders;
    if (searchTerm) {
        filteredOrders = orders.filter(o => 
            o.number.toLowerCase().includes(searchTerm) ||
            o.customer?.toLowerCase().includes(searchTerm) ||
            o.phone?.includes(searchTerm)
        );
    }

    if (filteredOrders.length === 0) {
        tbody.innerHTML = '';
        emptyState?.classList.remove('hidden');
        return;
    }

    emptyState?.classList.add('hidden');
    
    tbody.innerHTML = filteredOrders.map(order => `
        <tr>
            <td style="font-family: 'Space Mono', monospace;">${order.number}</td>
            <td>${order.date}</td>
            <td>${order.customer || 'N/A'}</td>
            <td>${order.items.length} item(s)</td>
            <td style="font-family: 'Space Mono', monospace; font-weight: 600;">${formatPrice(order.total)}</td>
            <td>
                <span class="status-badge ${order.status}">
                    ${order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                </span>
            </td>
            <td>
                <button class="btn btn-sm btn-secondary" onclick="viewOrderDetails('${order.number}')" title="View Details">👁️ View</button>
            </td>
        </tr>
    `).join('');
}

function renderAdsManager() {
    const adsGrid = document.getElementById('adsGrid');
    if (!adsGrid) return;

    adsGrid.innerHTML = ads.map(ad => `
        <div class="ad-card">
            <div class="ad-preview" style="background: ${ad.image ? `url('${ad.image}') center/cover` : ad.background};">
                <div class="ad-preview-overlay">
                    <div>
                        <h4>${ad.title}</h4>
                        <p>${ad.subtitle}</p>
                    </div>
                </div>
            </div>
            <div class="ad-info">
                <h4>${ad.badge}</h4>
                <p>${ad.title.substring(0, 40)}${ad.title.length > 40 ? '...' : ''}</p>
                <div class="ad-actions">
                    <button class="btn btn-sm btn-secondary" onclick="editAd(${ad.id})">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteAd(${ad.id})">Delete</button>
                </div>
            </div>
        </div>
    `).join('');
}

function renderCategoriesManager() {
    const categoriesGrid = document.getElementById('categoriesGrid');
    if (!categoriesGrid) return;

    categoriesGrid.innerHTML = categories.map(cat => `
        <div class="category-manage-card">
            <span class="category-manage-emoji">${cat.emoji}</span>
            <div class="category-manage-info">
                <strong>${cat.name}</strong>
                <small>ID: ${cat.id}</small>
            </div>
            <div class="category-manage-actions">
                <button class="action-btn" onclick="editCategory('${cat.id}')" title="Edit">✏️</button>
                <button class="action-btn delete" onclick="deleteCategory('${cat.id}')" title="Delete">🗑️</button>
            </div>
        </div>
    `).join('');
}

function switchTab(tab) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        const onclickAttr = btn.getAttribute('onclick');
        if (onclickAttr && onclickAttr.includes(`'${tab}'`)) {
            btn.classList.add('active');
        }
    });

    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.add('hidden');
    });
    
    const tabContent = document.getElementById(`${tab}Tab`);
    if (tabContent) {
        tabContent.classList.remove('hidden');
        
        // Update analytics when switching to analytics tab
        if (tab === 'analytics') {
            updateCategoryStats();
            updateCategoryChart();
            updateMonthlyRevenue();
        }
        
        // Update alerts when switching to alerts tab
        if (tab === 'alerts') {
            renderAlerts();
        }
        
        // Update reviews when switching to reviews tab
        if (tab === 'reviews') {
            renderReviews();
        }
    }
}

// ============================================
// Product Management (Admin)
// ============================================

function openAddProductModal() {
    document.getElementById('productModalTitle').textContent = 'Add New Product';
    document.getElementById('productForm').reset();
    document.getElementById('productId').value = '';
    document.getElementById('productImagePreview').style.display = 'none';
    renderCategoryOptions();
    document.getElementById('productModal')?.classList.add('active');
}

function renderCategoryOptions() {
    const select = document.getElementById('productCategory');
    if (!select) return;
    
    select.innerHTML = `
        <option value="">Select category</option>
        ${categories.map(cat => `<option value="${cat.id}">${cat.name}</option>`).join('')}
    `;
}

function editProduct(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    document.getElementById('productModalTitle').textContent = 'Edit Product';
    document.getElementById('productId').value = product.id;
    document.getElementById('productName').value = product.name;
    renderCategoryOptions();
    document.getElementById('productCategory').value = product.category;
    document.getElementById('productPrice').value = product.price;
    document.getElementById('productDiscount').value = product.discount || 0;
    document.getElementById('productStock').value = product.stock;
    document.getElementById('productBrand').value = product.brand || '';
    document.getElementById('productWeight').value = product.weight || '';
    document.getElementById('productSpecs').value = product.specifications || '';
    document.getElementById('productDescription').value = product.description;
    
    const preview = document.getElementById('productImagePreview');
    if (product.image) {
        preview.src = product.image;
        preview.style.display = 'block';
    } else {
        preview.style.display = 'none';
    }
    
    document.getElementById('productModal')?.classList.add('active');
}

function closeProductModal() {
    document.getElementById('productModal')?.classList.remove('active');
}

function handleProductImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const preview = document.getElementById('productImagePreview');
        preview.src = e.target.result;
        preview.style.display = 'block';
    };
    reader.readAsDataURL(file);
}

function handleProductSubmit(event) {
    event.preventDefault();
    
    const productId = document.getElementById('productId').value;
    const imagePreview = document.getElementById('productImagePreview');
    
    const productData = {
        name: document.getElementById('productName').value,
        category: document.getElementById('productCategory').value,
        price: parseFloat(document.getElementById('productPrice').value),
        discount: parseInt(document.getElementById('productDiscount').value) || 0,
        stock: parseInt(document.getElementById('productStock').value),
        brand: document.getElementById('productBrand').value || '',
        weight: document.getElementById('productWeight').value || '',
        specifications: document.getElementById('productSpecs').value || '',
        description: document.getElementById('productDescription').value || '',
        image: imagePreview.style.display !== 'none' ? imagePreview.src : ''
    };

    if (productId) {
        const index = products.findIndex(p => p.id === parseInt(productId));
        if (index !== -1) {
            products[index] = { ...products[index], ...productData };
        }
    } else {
        const newId = Math.max(...products.map(p => p.id), 0) + 1;
        products.push({
            id: newId,
            ...productData
        });
    }

    saveProducts();
    closeProductModal();
    renderProductsTable();
    updateAdminStats();
}

function deleteProduct(productId) {
    if (confirm('Are you sure you want to delete this product?')) {
        const index = products.findIndex(p => p.id === productId);
        if (index !== -1) {
            products.splice(index, 1);
            saveProducts();
            renderProductsTable();
            updateAdminStats();
        }
    }
}

function clearOrders() {
    if (confirm('Are you sure you want to clear all orders? This cannot be undone.')) {
        orders = [];
        localStorage.setItem('s7_orders', JSON.stringify(orders));
        renderOrdersTable();
        updateAdminStats();
    }
}

// ============================================
// Category Management (Admin)
// ============================================

function openAddCategoryModal() {
    document.getElementById('categoryModalTitle').textContent = 'Add New Category';
    document.getElementById('categoryForm').reset();
    document.getElementById('categoryOldId').value = '';
    document.getElementById('categoryModal')?.classList.add('active');
}

function editCategory(categoryId) {
    const category = categories.find(c => c.id === categoryId);
    if (!category) return;

    document.getElementById('categoryModalTitle').textContent = 'Edit Category';
    document.getElementById('categoryOldId').value = category.id;
    document.getElementById('categoryId').value = category.id;
    document.getElementById('categoryName').value = category.name;
    document.getElementById('categoryEmoji').value = category.emoji;
    
    document.getElementById('categoryModal')?.classList.add('active');
}

function closeCategoryModal() {
    document.getElementById('categoryModal')?.classList.remove('active');
}

function handleCategorySubmit(event) {
    event.preventDefault();
    
    const oldId = document.getElementById('categoryOldId').value;
    const categoryData = {
        id: document.getElementById('categoryId').value.toLowerCase().replace(/\s+/g, '-'),
        name: document.getElementById('categoryName').value,
        emoji: document.getElementById('categoryEmoji').value || '📦'
    };

    if (oldId) {
        const index = categories.findIndex(c => c.id === oldId);
        if (index !== -1) {
            // Update products with old category id
            if (oldId !== categoryData.id) {
                products.forEach(p => {
                    if (p.category === oldId) p.category = categoryData.id;
                });
                saveProducts();
            }
            categories[index] = categoryData;
        }
    } else {
        if (categories.find(c => c.id === categoryData.id)) {
            alert('A category with this ID already exists!');
            return;
        }
        categories.push(categoryData);
    }

    saveCategories();
    closeCategoryModal();
    renderCategoriesManager();
    renderCategoryOptions();
}

function deleteCategory(categoryId) {
    const productsInCategory = products.filter(p => p.category === categoryId).length;
    
    if (productsInCategory > 0) {
        alert(`Cannot delete this category. ${productsInCategory} product(s) are using it.`);
        return;
    }
    
    if (confirm('Are you sure you want to delete this category?')) {
        const index = categories.findIndex(c => c.id === categoryId);
        if (index !== -1) {
            categories.splice(index, 1);
            saveCategories();
            renderCategoriesManager();
        }
    }
}

// ============================================
// Ads Management (Admin)
// ============================================

function openAddAdModal() {
    document.getElementById('adModalTitle').textContent = 'Add New Advertisement';
    document.getElementById('adForm').reset();
    document.getElementById('adId').value = '';
    document.getElementById('adImagePreview').style.display = 'none';
    document.getElementById('adModal')?.classList.add('active');
}

function editAd(adId) {
    const ad = ads.find(a => a.id === adId);
    if (!ad) return;

    document.getElementById('adModalTitle').textContent = 'Edit Advertisement';
    document.getElementById('adId').value = ad.id;
    document.getElementById('adTitle').value = ad.title;
    document.getElementById('adSubtitle').value = ad.subtitle;
    document.getElementById('adBadge').value = ad.badge;
    document.getElementById('adBackground').value = ad.background;
    
    const preview = document.getElementById('adImagePreview');
    if (ad.image) {
        preview.src = ad.image;
        preview.style.display = 'block';
    } else {
        preview.style.display = 'none';
    }
    
    document.getElementById('adModal')?.classList.add('active');
}

function closeAdModal() {
    document.getElementById('adModal')?.classList.remove('active');
}

function handleAdImageUpload(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const preview = document.getElementById('adImagePreview');
        preview.src = e.target.result;
        preview.style.display = 'block';
    };
    reader.readAsDataURL(file);
}

function handleAdSubmit(event) {
    event.preventDefault();
    
    const adId = document.getElementById('adId').value;
    const imagePreview = document.getElementById('adImagePreview');
    
    const adData = {
        title: document.getElementById('adTitle').value,
        subtitle: document.getElementById('adSubtitle').value,
        badge: document.getElementById('adBadge').value,
        background: document.getElementById('adBackground').value || 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
        image: imagePreview.style.display !== 'none' ? imagePreview.src : ''
    };

    if (adId) {
        const index = ads.findIndex(a => a.id === parseInt(adId));
        if (index !== -1) {
            ads[index] = { ...ads[index], ...adData };
        }
    } else {
        const newId = Math.max(...ads.map(a => a.id), 0) + 1;
        ads.push({
            id: newId,
            ...adData
        });
    }

    localStorage.setItem('s7_ads', JSON.stringify(ads));
    closeAdModal();
    renderAdsManager();
}

function deleteAd(adId) {
    if (ads.length <= 1) {
        alert('You must have at least one advertisement.');
        return;
    }
    
    if (confirm('Are you sure you want to delete this advertisement?')) {
        const index = ads.findIndex(a => a.id === adId);
        if (index !== -1) {
            ads.splice(index, 1);
            localStorage.setItem('s7_ads', JSON.stringify(ads));
            renderAdsManager();
        }
    }
}

// ============================================
// Close modals on outside click
// ============================================

window.addEventListener('click', function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.classList.remove('active');
    }
});

// ============================================
// Review/Message Functions
// ============================================

function submitReview(event) {
    event.preventDefault();
    
    const name = document.getElementById('reviewName').value.trim();
    const email = document.getElementById('reviewEmail').value.trim();
    const message = document.getElementById('reviewMessage').value.trim();
    const rating = parseInt(document.getElementById('reviewRating').value) || 5;
    
    if (!name || !message) {
        alert('Please fill in your name and message.');
        return;
    }
    
    const review = {
        id: Date.now(),
        name: name,
        email: email || 'Not provided',
        message: message,
        rating: rating,
        date: new Date().toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        }),
        read: false,
        customerId: currentUser?.id || null
    };
    
    reviews.push(review);
    localStorage.setItem('s7_reviews', JSON.stringify(reviews));
    
    document.getElementById('reviewForm').reset();
    alert('Thank you for your review! We appreciate your feedback.');
    
    // Close review modal if it exists
    const reviewModal = document.getElementById('reviewModal');
    if (reviewModal) {
        reviewModal.classList.remove('active');
    }
}

function renderReviews() {
    const reviewsContainer = document.getElementById('reviewsList');
    if (!reviewsContainer) return;
    
    if (reviews.length === 0) {
        reviewsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">💬</div>
                <h3>No Reviews Yet</h3>
                <p>Customer reviews and messages will appear here.</p>
            </div>
        `;
        return;
    }
    
    reviewsContainer.innerHTML = reviews.map(review => `
        <div class="review-card ${!review.read ? 'unread' : ''}">
            <div class="review-header">
                <div class="review-user">
                    <div class="review-avatar">${review.name.charAt(0).toUpperCase()}</div>
                    <div>
                        <div class="review-name">${review.name}</div>
                        <div class="review-date">${review.date}</div>
                    </div>
                </div>
                <div class="review-rating">
                    ${'⭐'.repeat(review.rating)} ${review.rating}/5
                </div>
            </div>
            <div class="review-message">${review.message}</div>
            <div class="review-actions">
                <button class="btn btn-sm btn-secondary" onclick="markReviewRead(${review.id})" ${review.read ? 'style="display:none;"' : ''}>Mark as Read</button>
                <button class="btn btn-sm btn-danger" onclick="deleteReview(${review.id})">Delete</button>
            </div>
        </div>
    `).reverse().join('');
}

function markReviewRead(reviewId) {
    const review = reviews.find(r => r.id === reviewId);
    if (review) {
        review.read = true;
        localStorage.setItem('s7_reviews', JSON.stringify(reviews));
        renderReviews();
        updateAdminStats();
    }
}

function deleteReview(reviewId) {
    if (confirm('Are you sure you want to delete this review?')) {
        const index = reviews.findIndex(r => r.id === reviewId);
        if (index !== -1) {
            reviews.splice(index, 1);
            localStorage.setItem('s7_reviews', JSON.stringify(reviews));
            renderReviews();
            updateAdminStats();
        }
    }
}

// ============================================
// Order Details Functions
// ============================================

function viewOrderDetails(orderNumber) {
    const order = orders.find(o => o.number === orderNumber);
    if (!order) return;
    
    document.getElementById('orderDetailNumber').textContent = order.number;
    document.getElementById('orderDetailDate').textContent = order.date;
    document.getElementById('orderDetailCustomer').textContent = order.customer || 'N/A';
    document.getElementById('orderDetailPhone').textContent = order.phone || 'N/A';
    document.getElementById('orderDetailAddress').textContent = order.address || 'N/A';
    document.getElementById('orderDetailNote').textContent = order.note || 'No note';
    document.getElementById('orderDetailStatus').textContent = order.status.charAt(0).toUpperCase() + order.status.slice(1);
    document.getElementById('orderDetailStatus').className = `status-badge ${order.status}`;
    document.getElementById('orderDetailTotal').textContent = formatPrice(order.total);
    
    const itemsContainer = document.getElementById('orderDetailItems');
    itemsContainer.innerHTML = order.items.map((item, index) => `
        <div class="order-detail-item">
            <div class="order-detail-item-number">${index + 1}.</div>
            <div class="order-detail-item-info">
                <div class="order-detail-item-name">${item.name}</div>
                <div class="order-detail-item-specs">
                    Quantity: ${item.quantity} × ${formatPrice(item.price)} = ${formatPrice(item.subtotal)}
                </div>
            </div>
        </div>
    `).join('');
    
    document.getElementById('orderDetailModal')?.classList.add('active');
}

function closeOrderDetailModal() {
    document.getElementById('orderDetailModal')?.classList.remove('active');
}

// ============================================
// Analytics Functions
// ============================================

function updateCategoryStats() {
    const categoryStats = document.getElementById('categoryStats');
    if (!categoryStats) return;
    
    const stats = {};
    categories.forEach(cat => {
        const categoryProducts = products.filter(p => p.category === cat.id);
        const categoryOrders = orders.flatMap(order => 
            order.items.filter(item => {
                const product = products.find(p => p.name === item.name);
                return product && product.category === cat.id;
            })
        );
        
        stats[cat.id] = {
            name: cat.name,
            products: categoryProducts.length,
            orders: categoryOrders.length,
            totalQuantity: categoryOrders.reduce((sum, item) => sum + item.quantity, 0)
        };
    });
    
    categoryStats.innerHTML = Object.entries(stats).map(([catId, stat]) => `
        <div class="category-stat-card">
            <span class="category-stat-emoji">${getCategoryEmoji(catId)}</span>
            <div class="category-stat-info">
                <strong>${stat.name}</strong>
                <div class="category-stat-details">
                    <span>${stat.products} items</span>
                    <span>•</span>
                    <span>${stat.totalQuantity} sold</span>
                </div>
            </div>
        </div>
    `).join('');
}

function updateCategoryChart() {
    const canvas = document.getElementById('categoryChart');
    if (!canvas) return;
    
    // Calculate category purchase percentages
    const categoryOrders = {};
    orders.forEach(order => {
        order.items.forEach(item => {
            const product = products.find(p => p.name === item.name);
            if (product) {
                const catName = getCategoryName(product.category);
                if (!categoryOrders[catName]) {
                    categoryOrders[catName] = { quantity: 0, total: 0 };
                }
                categoryOrders[catName].quantity += item.quantity;
                categoryOrders[catName].total += item.subtotal;
            }
        });
    });
    
    const labels = Object.keys(categoryOrders);
    const data = Object.values(categoryOrders).map(cat => cat.quantity);
    const total = data.reduce((sum, val) => sum + val, 0);
    
    if (total === 0) {
        canvas.parentElement.innerHTML = '<p style="text-align:center; color:var(--text-muted); padding:40px;">No purchase data available yet.</p>';
        return;
    }
    
    // Use Chart.js if available, otherwise use simple HTML
    if (typeof Chart !== 'undefined') {
        const ctx = canvas.getContext('2d');
        if (window.categoryChartInstance) {
            window.categoryChartInstance.destroy();
        }
        
        window.categoryChartInstance = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: [
                        '#FF6B35',
                        '#0F3460',
                        '#E85A24',
                        '#1A1A2E',
                        '#16213E',
                        '#FF8F66'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 15,
                            font: {
                                family: 'Outfit',
                                size: 12
                            }
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const percentage = ((context.parsed / total) * 100).toFixed(1);
                                return context.label + ': ' + context.parsed + ' items (' + percentage + '%)';
                            }
                        }
                    }
                }
            }
        });
    }
}

function updateMonthlyRevenue() {
    const canvas = document.getElementById('monthlyRevenueChart');
    if (!canvas) return;
    
    // Calculate monthly revenue
    const monthlyRevenue = {};
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    orders.forEach(order => {
        // Parse order date - try multiple formats
        const dateStr = order.date;
        let orderDate = null;
        
        // Try to parse date string (format: "Jan 11, 2026, 12:37 AM")
        const dateMatch = dateStr.match(/(\w+)\s+(\d+),\s+(\d+)/);
        if (dateMatch) {
            const monthName = dateMatch[1];
            const day = dateMatch[2];
            const year = dateMatch[3];
            const monthIndex = monthNames.findIndex(m => m.toLowerCase() === monthName.toLowerCase());
            if (monthIndex !== -1) {
                orderDate = new Date(year, monthIndex, day);
            }
        }
        
        // Fallback: try to parse as ISO or use current date
        if (!orderDate || isNaN(orderDate.getTime())) {
            orderDate = new Date();
        }
        
        const monthKey = monthNames[orderDate.getMonth()];
        const yearKey = orderDate.getFullYear();
        const fullMonthKey = `${monthKey} ${yearKey}`;
        
        if (!monthlyRevenue[fullMonthKey]) {
            monthlyRevenue[fullMonthKey] = 0;
        }
        monthlyRevenue[fullMonthKey] += order.total;
    });
    
    // Get last 6 months
    const now = new Date();
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
        const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
        last6Months.push(monthNames[date.getMonth()] + ' ' + date.getFullYear());
    }
    
    const labels = last6Months;
    const data = last6Months.map(month => {
        return monthlyRevenue[month] || 0;
    });
    
    if (typeof Chart !== 'undefined') {
        const ctx = canvas.getContext('2d');
        if (window.monthlyRevenueChartInstance) {
            window.monthlyRevenueChartInstance.destroy();
        }
        
        window.monthlyRevenueChartInstance = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Monthly Revenue (TSh)',
                    data: data,
                    backgroundColor: 'rgba(255, 107, 53, 0.8)',
                    borderColor: '#FF6B35',
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return 'Revenue: ' + formatPrice(context.parsed.y);
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return formatPrice(value);
                            },
                            font: {
                                family: 'Outfit',
                                size: 11
                            }
                        },
                        grid: {
                            color: 'rgba(255, 255, 255, 0.1)'
                        }
                    },
                    x: {
                        ticks: {
                            font: {
                                family: 'Outfit',
                                size: 11
                            }
                        },
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
    
    // Also update monthly revenue stats
    const monthlyStatsContainer = document.getElementById('monthlyRevenueStats');
    if (monthlyStatsContainer) {
        const totalRevenue = data.reduce((sum, val) => sum + val, 0);
        const avgRevenue = totalRevenue / 6;
        const maxRevenue = Math.max(...data);
        const maxMonth = labels[data.indexOf(maxRevenue)];
        
        monthlyStatsContainer.innerHTML = `
            <div class="revenue-stat-card">
                <div class="revenue-stat-label">Total (6 Months)</div>
                <div class="revenue-stat-value">${formatPrice(totalRevenue)}</div>
            </div>
            <div class="revenue-stat-card">
                <div class="revenue-stat-label">Average Monthly</div>
                <div class="revenue-stat-value">${formatPrice(Math.round(avgRevenue))}</div>
            </div>
            <div class="revenue-stat-card">
                <div class="revenue-stat-label">Best Month</div>
                <div class="revenue-stat-value">${maxMonth}</div>
                <div class="revenue-stat-sub">${formatPrice(maxRevenue)}</div>
            </div>
        `;
    }
}

// ============================================
// Alerts Functions
// ============================================

function renderAlerts() {
    const alertsContainer = document.getElementById('alertsList');
    if (!alertsContainer) return;
    
    const alerts = [];
    
    // Low stock alerts
    const lowStockItems = products.filter(p => p.stock > 0 && p.stock < 10);
    lowStockItems.forEach(item => {
        alerts.push({
            type: 'warning',
            message: `${item.name} is low in stock (${item.stock} remaining)`,
            date: new Date().toLocaleDateString()
        });
    });
    
    // Out of stock alerts
    const outOfStockItems = products.filter(p => p.stock === 0);
    outOfStockItems.forEach(item => {
        alerts.push({
            type: 'danger',
            message: `${item.name} is out of stock`,
            date: new Date().toLocaleDateString()
        });
    });
    
    // New reviews
    const unreadReviews = reviews.filter(r => !r.read);
    unreadReviews.forEach(review => {
        alerts.push({
            type: 'info',
            message: `New review from ${review.name}: ${review.message.substring(0, 50)}...`,
            date: review.date
        });
    });
    
    if (alerts.length === 0) {
        alertsContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">✓</div>
                <h3>No Alerts</h3>
                <p>Everything looks good!</p>
            </div>
        `;
        return;
    }
    
    alertsContainer.innerHTML = alerts.map((alert, index) => `
        <div class="alert-item ${alert.type}">
            <div class="alert-icon">
                ${alert.type === 'warning' ? '⚠️' : alert.type === 'danger' ? '🚨' : '💬'}
            </div>
            <div class="alert-content">
                <div class="alert-message">${alert.message}</div>
                <div class="alert-date">${alert.date}</div>
            </div>
        </div>
    `).join('');
}

// ============================================
// Keyboard shortcuts
// ============================================

document.addEventListener('keydown', function(event) {
    if (event.key === 'Escape') {
        closeLoginModal();
        closeRegisterModal();
        closeProfileModal();
        closeCheckoutModal();
        closeReceiptModal();
        closeProductModal();
        closeAdModal();
        closeCategoryModal();
        closeProductDetail();
        closeOrderDetailModal();
        
        const reviewModal = document.getElementById('reviewModal');
        if (reviewModal) {
            reviewModal.classList.remove('active');
        }
        
        const cartSidebar = document.getElementById('cartSidebar');
        if (cartSidebar?.classList.contains('active')) {
            toggleCart();
        }
    }
});
