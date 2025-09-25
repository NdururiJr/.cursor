import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seed...');

  // Create users
  const admin = await prisma.user.upsert({
    where: { email: 'admin@pos.com' },
    update: {},
    create: {
      email: 'admin@pos.com',
      name: 'System Administrator',
      role: 'ADMIN',
      isActive: true,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager@pos.com' },
    update: {},
    create: {
      email: 'manager@pos.com',
      name: 'Store Manager',
      role: 'MANAGER',
      isActive: true,
    },
  });

  const cashier = await prisma.user.upsert({
    where: { email: 'cashier@pos.com' },
    update: {},
    create: {
      email: 'cashier@pos.com',
      name: 'John Cashier',
      role: 'CASHIER',
      isActive: true,
    },
  });

  const driver = await prisma.user.upsert({
    where: { email: 'driver@pos.com' },
    update: {},
    create: {
      email: 'driver@pos.com',
      name: 'Mike Driver',
      phone: '254712345678',
      role: 'DRIVER',
      isActive: true,
    },
  });

  // Create product categories
  const categories = [
    'Electronics',
    'Clothing',
    'Food & Beverages',
    'Home & Garden',
    'Health & Beauty',
    'Sports & Outdoors',
  ];

  // Create products
  const products = [
    {
      name: 'Samsung Galaxy S23',
      description: 'Latest Samsung smartphone',
      price: 89999.99,
      sku: 'SAMSUNG-S23-001',
      barcode: '1234567890123',
      category: 'Electronics',
      stock: 10,
      minStock: 2,
    },
    {
      name: 'Nike Air Max 270',
      description: 'Comfortable running shoes',
      price: 12999.99,
      sku: 'NIKE-AM270-001',
      barcode: '1234567890124',
      category: 'Sports & Outdoors',
      stock: 25,
      minStock: 5,
    },
    {
      name: 'Coca Cola 500ml',
      description: 'Refreshing soft drink',
      price: 89.99,
      sku: 'COCA-COLA-500ML',
      barcode: '1234567890125',
      category: 'Food & Beverages',
      stock: 100,
      minStock: 20,
    },
    {
      name: 'Levi\'s 501 Jeans',
      description: 'Classic blue jeans',
      price: 4999.99,
      sku: 'LEVIS-501-001',
      barcode: '1234567890126',
      category: 'Clothing',
      stock: 15,
      minStock: 3,
    },
    {
      name: 'iPhone 15 Pro',
      description: 'Latest Apple smartphone',
      price: 129999.99,
      sku: 'APPLE-IP15P-001',
      barcode: '1234567890127',
      category: 'Electronics',
      stock: 5,
      minStock: 1,
    },
    {
      name: 'Adidas T-Shirt',
      description: 'Comfortable cotton t-shirt',
      price: 2999.99,
      sku: 'ADIDAS-TS-001',
      barcode: '1234567890128',
      category: 'Clothing',
      stock: 30,
      minStock: 5,
    },
    {
      name: 'Red Bull Energy Drink',
      description: 'Energy drink 250ml',
      price: 149.99,
      sku: 'REDBULL-250ML',
      barcode: '1234567890129',
      category: 'Food & Beverages',
      stock: 50,
      minStock: 10,
    },
    {
      name: 'MacBook Pro M3',
      description: 'Apple laptop computer',
      price: 249999.99,
      sku: 'APPLE-MBP-M3-001',
      barcode: '1234567890130',
      category: 'Electronics',
      stock: 3,
      minStock: 1,
    },
  ];

  for (const productData of products) {
    await prisma.product.upsert({
      where: { sku: productData.sku },
      update: {},
      create: productData,
    });
  }

  // Create sample orders
  const order1 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-001',
      subtotal: 102999.98,
      tax: 16479.99,
      total: 119479.97,
      status: 'CONFIRMED',
      cashierId: cashier.id,
      items: {
        create: [
          {
            productId: (await prisma.product.findUnique({ where: { sku: 'SAMSUNG-S23-001' } }))!.id,
            quantity: 1,
            price: 89999.99,
            subtotal: 89999.99,
          },
          {
            productId: (await prisma.product.findUnique({ where: { sku: 'NIKE-AM270-001' } }))!.id,
            quantity: 1,
            price: 12999.99,
            subtotal: 12999.99,
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 119479.97,
            method: 'MPESA_STK_PUSH',
            status: 'COMPLETED',
            reference: 'STK-001',
            mpesaReceipt: 'NLJ7RT61SV',
            phoneNumber: '254712345678',
            processedAt: new Date(),
          },
        ],
      },
    },
  });

  const order2 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-002',
      subtotal: 239.98,
      tax: 38.40,
      total: 278.38,
      status: 'DELIVERED',
      cashierId: cashier.id,
      driverId: driver.id,
      items: {
        create: [
          {
            productId: (await prisma.product.findUnique({ where: { sku: 'COCA-COLA-500ML' } }))!.id,
            quantity: 2,
            price: 89.99,
            subtotal: 179.98,
          },
          {
            productId: (await prisma.product.findUnique({ where: { sku: 'REDBULL-250ML' } }))!.id,
            quantity: 1,
            price: 149.99,
            subtotal: 149.99,
          },
        ],
      },
      payments: {
        create: [
          {
            amount: 278.38,
            method: 'CASH',
            status: 'COMPLETED',
            reference: 'CASH-001',
            processedAt: new Date(),
          },
        ],
      },
      delivery: {
        create: {
          status: 'DELIVERED',
          address: '123 Main Street, Nairobi',
          city: 'Nairobi',
          coordinates: '-1.2921,36.8219',
          deliveredAt: new Date(),
          proofOfDelivery: 'https://example.com/pod/001.jpg',
        },
      },
    },
  });

  // Create M-Pesa transactions
  await prisma.mpesaTransaction.create({
    data: {
      transactionType: 'STK_PUSH',
      amount: 119479.97,
      phoneNumber: '254712345678',
      accountReference: 'ORDER-ORD-001',
      transactionDesc: 'Payment for Order ORD-001',
      mpesaReceipt: 'NLJ7RT61SV',
      transactionDate: new Date(),
      resultCode: 0,
      resultDesc: 'Success',
      isReconciled: false,
    },
  });

  // Create system logs
  await prisma.systemLog.createMany({
    data: [
      {
        level: 'INFO',
        message: 'Database seeded successfully',
        metadata: { users: 4, products: 8, orders: 2 },
      },
      {
        level: 'INFO',
        message: 'Sample data created for testing',
        metadata: { environment: 'development' },
      },
    ],
  });

  console.log('✅ Database seeded successfully!');
  console.log('👥 Users created:', { admin: admin.email, manager: manager.email, cashier: cashier.email, driver: driver.email });
  console.log('📦 Products created:', products.length);
  console.log('📋 Orders created:', 2);
}

main()
  .catch((e) => {
    console.error('❌ Error seeding database:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
