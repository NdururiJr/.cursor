import React, { useState } from 'react';
import { Search, Package, AlertCircle } from 'lucide-react';
import { Product, CartItem } from '../../types';

interface ProductGridProps {
  products: Product[];
  onAddToCart: (product: Product, quantity: number) => void;
  cartItems: CartItem[];
}

const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  onAddToCart,
  cartItems,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Get unique categories
  const categories = ['all', ...Array.from(new Set(products.map(p => p.category).filter(Boolean)))];

  // Filter products
  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.sku.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
    return matchesSearch && matchesCategory && product.isActive;
  });

  const getCartQuantity = (productId: string) => {
    const cartItem = cartItems.find(item => item.product.id === productId);
    return cartItem ? cartItem.quantity : 0;
  };

  const isOutOfStock = (product: Product) => product.stock <= 0;

  return (
    <div className="bg-white rounded-lg shadow-lg p-6 h-full flex flex-col">
      {/* Search and Filters */}
      <div className="mb-6 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Search products by name or SKU..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => setSelectedCategory(category)}
              className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
                selectedCategory === category
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {category === 'all' ? 'All Products' : category}
            </button>
          ))}
        </div>
      </div>

      {/* Products Grid */}
      <div className="flex-1 overflow-y-auto">
        {filteredProducts.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-gray-500">
            <div className="text-center">
              <Package className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg">No products found</p>
              <p className="text-sm">Try adjusting your search or filters</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map((product) => {
              const cartQuantity = getCartQuantity(product.id);
              const isOutOfStockProduct = isOutOfStock(product);

              return (
                <div
                  key={product.id}
                  className={`bg-white border-2 rounded-lg p-4 transition-all duration-200 ${
                    isOutOfStockProduct
                      ? 'border-red-200 bg-red-50 opacity-60'
                      : 'border-gray-200 hover:border-primary-300 hover:shadow-md'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Product Info */}
                    <div>
                      <h3 className="font-medium text-gray-900 text-sm line-clamp-2">
                        {product.name}
                      </h3>
                      <p className="text-gray-600 text-xs mt-1">
                        {product.sku}
                      </p>
                      {product.category && (
                        <span className="inline-block bg-gray-100 text-gray-600 text-xs px-2 py-1 rounded-full mt-1">
                          {product.category}
                        </span>
                      )}
                    </div>

                    {/* Price */}
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-semibold text-primary-600">
                        KES {product.price.toFixed(2)}
                      </span>
                      {isOutOfStockProduct && (
                        <AlertCircle className="w-4 h-4 text-red-500" />
                      )}
                    </div>

                    {/* Stock Info */}
                    <div className="text-xs text-gray-500">
                      Stock: {product.stock}
                    </div>

                    {/* Add to Cart */}
                    {isOutOfStockProduct ? (
                      <button
                        disabled
                        className="w-full py-2 px-4 bg-gray-300 text-gray-500 rounded-lg cursor-not-allowed"
                      >
                        Out of Stock
                      </button>
                    ) : (
                      <div className="space-y-2">
                        {cartQuantity > 0 && (
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-gray-600">In cart:</span>
                            <span className="font-medium">{cartQuantity}</span>
                          </div>
                        )}
                        <button
                          onClick={() => onAddToCart(product, 1)}
                          className="w-full py-2 px-4 bg-primary-600 hover:bg-primary-700 text-white rounded-lg font-medium transition-colors"
                        >
                          {cartQuantity > 0 ? 'Add More' : 'Add to Cart'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductGrid;
