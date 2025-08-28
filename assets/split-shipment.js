/**
 * Split Shipment Handler for Swell B2B
 * File: assets/split-shipment.js
 * 
 * Instructions:
 * 1. Create file: touch assets/split-shipment.js
 * 2. Copy this entire code into that file
 * 3. Save the file
 */

class SplitShipmentHandler {
  constructor() {
    this.customizationProperties = [
      'custom_text',
      'personalization', 
      'custom_color',
      'engraving_text',
      'monogram',
      'custom_size',
      'custom_logo',
      'embroidery',
      'custom_design'
    ];
    
    this.init();
  }

  init() {
    // Initialize when DOM is ready
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => this.setupEventListeners());
    } else {
      this.setupEventListeners();
    }
  }

  setupEventListeners() {
    // Listen for cart updates
    document.addEventListener('cart:updated', () => this.analyzeCart());
    
    // Listen for product form submissions
    const productForms = document.querySelectorAll('form[action*="/cart/add"]');
    productForms.forEach(form => {
      form.addEventListener('submit', (e) => this.handleProductAdd(e));
    });

    // Analyze cart on page load
    this.analyzeCart();
  }

  /**
   * Check if a product has customization properties
   * @param {Object} lineItem - Cart line item or product variant
   * @returns {Boolean}
   */
  isCustomizedProduct(lineItem) {
    if (!lineItem.properties) return false;
    
    return Object.keys(lineItem.properties).some(propName => 
      this.customizationProperties.some(customProp => 
        propName.toLowerCase().includes(customProp.toLowerCase())
      )
    );
  }

  /**
   * Analyze current cart and determine split shipment needs
   * @returns {Object} Split shipment analysis
   */
  async analyzeCart() {
    try {
      const cart = await this.getCart();
      return this.processCartForSplitShipment(cart);
    } catch (error) {
      console.error('Error analyzing cart:', error);
      return null;
    }
  }

  /**
   * Process cart items and categorize for split shipment
   * @param {Object} cart - Shopify cart object
   * @returns {Object} Shipment analysis
   */
  processCartForSplitShipment(cart) {
    const standardItems = [];
    const customizedItems = [];
    
    cart.items.forEach(item => {
      if (this.isCustomizedProduct(item)) {
        customizedItems.push(item);
      } else {
        standardItems.push(item);
      }
    });

    const analysis = {
      requiresSplit: customizedItems.length > 0 && standardItems.length > 0,
      standardItems,
      customizedItems,
      splitGroups: this.groupCustomizedItems(customizedItems),
      estimatedShipping: this.calculateShippingEstimates(standardItems, customizedItems)
    };

    // Update UI with split shipment info
    this.updateSplitShipmentUI(analysis);
    
    return analysis;
  }

  /**
   * Group customized items by processing requirements
   * @param {Array} customizedItems - Array of customized line items
   * @returns {Array} Grouped items
   */
  groupCustomizedItems(customizedItems) {
    const groups = {};
    
    customizedItems.forEach(item => {
      const groupKey = this.determineGroupKey(item);
      if (!groups[groupKey]) {
        groups[groupKey] = {
          key: groupKey,
          items: [],
          processingTime: this.getProcessingTime(groupKey),
          description: this.getGroupDescription(groupKey)
        };
      }
      groups[groupKey].items.push(item);
    });
    
    return Object.values(groups);
  }

  /**
   * Determine grouping key for customized items
   * @param {Object} item - Line item
   * @returns {String} Group key
   */
  determineGroupKey(item) {
    const props = Object.keys(item.properties).map(k => k.toLowerCase());
    
    // Group by customization complexity
    if (props.some(p => p.includes('engraving') || p.includes('embroidery'))) {
      return 'engraving_required';
    }
    if (props.some(p => p.includes('custom_color') || p.includes('custom_design'))) {
      return 'custom_production';
    }
    if (props.some(p => p.includes('monogram') || p.includes('personalization'))) {
      return 'personalization';
    }
    
    return 'basic_customization';
  }

  /**
   * Get processing time for group type
   * @param {String} groupKey - Group identifier
   * @returns {String} Processing time description
   */
  getProcessingTime(groupKey) {
    const times = {
      'engraving_required': '7-10 business days',
      'custom_production': '5-7 business days', 
      'personalization': '3-5 business days',
      'basic_customization': '2-3 business days'
    };
    
    return times[groupKey] || '3-5 business days';
  }

  /**
   * Get description for group type
   * @param {String} groupKey - Group identifier  
   * @returns {String} Group description
   */
  getGroupDescription(groupKey) {
    const descriptions = {
      'engraving_required': 'Engraved & Embroidered Items',
      'custom_production': 'Custom Designed Products',
      'personalization': 'Personalized Items', 
      'basic_customization': 'Customized Products'
    };
    
    return descriptions[groupKey] || 'Customized Products';
  }

  /**
   * Calculate shipping time estimates
   * @param {Array} standardItems - Standard products
   * @param {Array} customizedItems - Customized products  
   * @returns {Object} Shipping estimates
   */
  calculateShippingEstimates(standardItems, customizedItems) {
    return {
      standard: {
        items: standardItems.length,
        timeframe: '1-2 business days',
        description: 'Ready to ship items'
      },
      customized: {
        items: customizedItems.length,
        timeframe: '3-10 business days',
        description: 'Custom production required'
      }
    };
  }

  /**
   * Update UI elements with split shipment information
   * @param {Object} analysis - Shipment analysis
   */
  updateSplitShipmentUI(analysis) {
    // Remove existing split shipment notices
    document.querySelectorAll('.split-shipment-notice').forEach(el => el.remove());
    
    if (!analysis.requiresSplit) return;

    // Add split shipment notice to cart
    this.addSplitShipmentNotice(analysis);
    
    // Update cart items with shipping info
    this.updateCartItemShippingInfo(analysis);
  }

  /**
   * Add split shipment notice to cart
   * @param {Object} analysis - Shipment analysis
   */
  addSplitShipmentNotice(analysis) {
    const cartContainer = document.querySelector('.cart, .drawer__inner, #cart-drawer');
    if (!cartContainer) return;

    const notice = document.createElement('div');
    notice.className = 'split-shipment-notice';
    notice.innerHTML = this.generateSplitShipmentHTML(analysis);

    // Insert at top of cart
    const cartContent = cartContainer.querySelector('.cart__items, .drawer__contents');
    if (cartContent) {
      cartContent.insertBefore(notice, cartContent.firstChild);
    }
  }

  /**
   * Generate HTML for split shipment notice
   * @param {Object} analysis - Shipment analysis
   * @returns {String} HTML content
   */
  generateSplitShipmentHTML(analysis) {
    const { standardItems, splitGroups, estimatedShipping } = analysis;
    
    let html = `
      <div class="split-shipment-info">
        <h3>📦 Split Shipment Information</h3>
        <p>Your order will be shipped in multiple packages:</p>
        
        <div class="shipment-groups">
    `;

    // Standard items shipment
    if (standardItems.length > 0) {
      html += `
        <div class="shipment-group standard">
          <div class="group-header">
            <strong>Package 1: Ready-to-Ship Items</strong>
            <span class="timeline">${estimatedShipping.standard.timeframe}</span>
          </div>
          <ul class="group-items">
            ${standardItems.map(item => `<li>${item.product_title} (${item.quantity})</li>`).join('')}
          </ul>
        </div>
      `;
    }

    // Customized items shipments
    splitGroups.forEach((group, index) => {
      html += `
        <div class="shipment-group customized">
          <div class="group-header">
            <strong>Package ${standardItems.length > 0 ? index + 2 : index + 1}: ${group.description}</strong>
            <span class="timeline">${group.processingTime}</span>
          </div>
          <ul class="group-items">
            ${group.items.map(item => `<li>${item.product_title} (${item.quantity})</li>`).join('')}
          </ul>
        </div>
      `;
    });

    html += `
        </div>
        <p class="split-shipment-note">
          <small>You'll receive separate tracking numbers for each shipment.</small>
        </p>
      </div>
    `;

    return html;
  }

  /**
   * Update individual cart items with shipping timeline info
   * @param {Object} analysis - Shipment analysis
   */
  updateCartItemShippingInfo(analysis) {
    const cartItems = document.querySelectorAll('.cart__item, .drawer__item');
    
    cartItems.forEach(itemElement => {
      const variantId = this.getVariantIdFromElement(itemElement);
      if (!variantId) return;

      // Find corresponding cart item
      const cartItem = [...analysis.standardItems, ...analysis.customizedItems]
        .find(item => item.variant_id == variantId);
      
      if (!cartItem) return;

      // Add shipping timeline
      const isCustomized = analysis.customizedItems.includes(cartItem);
      const timeline = isCustomized ? 
        this.getProcessingTime(this.determineGroupKey(cartItem)) : 
        '1-2 business days';

      this.addShippingTimelineToItem(itemElement, timeline, isCustomized);
    });
  }

  /**
   * Get variant ID from cart item element
   * @param {Element} element - Cart item element
   * @returns {String|null} Variant ID
   */
  getVariantIdFromElement(element) {
    // Try different methods to get variant ID
    const variantInput = element.querySelector('input[name*="updates"]');
    if (variantInput) {
      const name = variantInput.getAttribute('name');
      const match = name.match(/updates\[(\d+)\]/);
      return match ? match[1] : null;
    }
    
    // Try data attributes
    return element.dataset.variantId || element.dataset.id;
  }

  /**
   * Add shipping timeline info to cart item
   * @param {Element} itemElement - Cart item element
   * @param {String} timeline - Shipping timeline
   * @param {Boolean} isCustomized - Whether item is customized
   */
  addShippingTimelineToItem(itemElement, timeline, isCustomized) {
    // Remove existing timeline
    const existingTimeline = itemElement.querySelector('.shipping-timeline');
    if (existingTimeline) existingTimeline.remove();

    const timelineElement = document.createElement('div');
    timelineElement.className = `shipping-timeline ${isCustomized ? 'customized' : 'standard'}`;
    timelineElement.innerHTML = `
      <span class="timeline-icon">${isCustomized ? '🎨' : '📦'}</span>
      <span class="timeline-text">Ships in ${timeline}</span>
    `;

    // Insert timeline info
    const itemDetails = itemElement.querySelector('.cart__item-details, .drawer__item-details');
    if (itemDetails) {
      itemDetails.appendChild(timelineElement);
    }
  }

  /**
   * Handle product form submission to check for customization
   * @param {Event} event - Form submit event
   */
  handleProductAdd(event) {
    const form = event.target;
    const formData = new FormData(form);
    
    // Check if any properties indicate customization
    let hasCustomization = false;
    for (let [key, value] of formData.entries()) {
      if (key.startsWith('properties[') && value.trim() !== '') {
        const propName = key.replace('properties[', '').replace(']', '');
        if (this.customizationProperties.some(customProp => 
            propName.toLowerCase().includes(customProp.toLowerCase()))) {
          hasCustomization = true;
          break;
        }
      }
    }

    if (hasCustomization) {
      // Add visual indicator that this will be a split shipment
      this.showCustomizationNotice();
    }
  }

  /**
   * Show notice when customized product is added
   */
  showCustomizationNotice() {
    const notice = document.createElement('div');
    notice.className = 'customization-notice';
    notice.innerHTML = `
      <div class="notice-content">
        <span class="notice-icon">🎨</span>
        <span class="notice-text">Customized item added! This may ship separately.</span>
      </div>
    `;
    
    document.body.appendChild(notice);
    
    // Auto-remove notice after 3 seconds
    setTimeout(() => {
      notice.remove();
    }, 3000);
  }

  /**
   * Get current cart via AJAX
   * @returns {Promise<Object>} Cart object
   */
  async getCart() {
    const response = await fetch('/cart.js');
    return response.json();
  }
}

// Initialize split shipment handler
new SplitShipmentHandler();
