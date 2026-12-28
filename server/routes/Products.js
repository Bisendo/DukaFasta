const express = require("express");
const router = express.Router();

const jwt = require("jsonwebtoken");
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const { Product, User } = require("../models");

// ========================================
// UPLOAD DIRECTORY
// ========================================

const uploadDirectory = path.join(__dirname, "../uploads");

if (!fs.existsSync(uploadDirectory)) {
  fs.mkdirSync(uploadDirectory, { recursive: true });
}

// ========================================
// MULTER CONFIGURATION
// ========================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const filename = `product-${Date.now()}-${Math.round(
      Math.random() * 1e9
    )}${extension}`;

    cb(null, filename);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/gif"
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(
        new Error("Only JPG, PNG, WEBP and GIF images are allowed.")
      );
    }

    cb(null, true);
  }
});

// ========================================
// AUTHENTICATION
// ========================================

const authenticate = (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required."
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const userId =
      decoded.id ||
      decoded.userId ||
      decoded.user?.id ||
      decoded.ownerId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
      });
    }

    req.user = {
      ...decoded,
      id: userId
    };

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token."
    });
  }
};

// ========================================
// GET THE OWNER ID
// ========================================

const getOwnerId = async (req) => {
  // An owner owns their own products.
  if (req.user.role === "owner") {
    return req.user.id;
  }

  // A shopkeeper sees products belonging to their owner.
  if (req.user.role === "shopkeeper") {
    const shopkeeper = await User.findByPk(req.user.id);

    if (!shopkeeper || !shopkeeper.ownerId) {
      return null;
    }

    return shopkeeper.ownerId;
  }

  return null;
};

// ========================================
// ROLE CHECK
// ========================================

const requireOwner = (req, res, next) => {
  if (req.user.role !== "owner") {
    return res.status(403).json({
      success: false,
      message: "Only the owner can manage products."
    });
  }

  next();
};

// ========================================
// SKU GENERATOR
// ========================================

const CATEGORY_CODES = {
  "T-Shirts": "TS",
  Shirts: "SH",
  Trousers: "TR",
  Jeans: "JN",
  Shorts: "ST",
  Hoodies: "HD",
  Jackets: "JK",
  Dresses: "DR",
  Skirts: "SK",
  Shoes: "SHS",
  Sneakers: "SN",
  Caps: "CP",
  Accessories: "AC",
  Other: "OT"
};

const cleanSKUValue = (value) => {
  return (
    String(value || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 12) || "NA"
  );
};

const generateSKU = (product) => {
  const categoryCode = CATEGORY_CODES[product.category] || "OT";
  const sizeCode = cleanSKUValue(product.size);
  const colorCode = cleanSKUValue(product.color);
  const productNumber = String(product.id).padStart(4, "0");

  return `BIE-${categoryCode}-${sizeCode}-${colorCode}-${productNumber}`;
};

// ========================================
// VALIDATE PRODUCT DATA
// ========================================

const validateProduct = (data) => {
  const {
    description,
    category,
    size,
    color,
    purchasePrice,
    salesPrice,
    stockQuantity
  } = data;

  if (
    !description ||
    !String(description).trim() ||
    !category ||
    !String(category).trim() ||
    !size ||
    !String(size).trim() ||
    !color ||
    !String(color).trim()
  ) {
    return "Description, category, size and colour are required.";
  }

  const buyPrice = Number(purchasePrice);
  const sellPrice = Number(salesPrice);
  const quantity = Number(stockQuantity);

  if (
    purchasePrice === undefined ||
    purchasePrice === "" ||
    salesPrice === undefined ||
    salesPrice === "" ||
    !Number.isFinite(buyPrice) ||
    !Number.isFinite(sellPrice) ||
    buyPrice < 0 ||
    sellPrice < 0
  ) {
    return "Please enter valid product prices.";
  }

  if (sellPrice <= buyPrice) {
    return "Selling price must be higher than purchase price.";
  }

  if (
    stockQuantity === undefined ||
    stockQuantity === "" ||
    !Number.isInteger(quantity) ||
    quantity < 0
  ) {
    return "Stock quantity must be a non-negative whole number.";
  }

  return null;
};

// ========================================
// IMAGE HELPERS
// ========================================

const getImageUrl = (filename) => {
  if (!filename) return null;
  return `/uploads/${filename}`;
};

const deleteImageFile = (imageUrl) => {
  if (!imageUrl) return;

  const filename = path.basename(imageUrl);
  const imagePath = path.join(uploadDirectory, filename);

  if (fs.existsSync(imagePath)) {
    fs.unlink(imagePath, (error) => {
      if (error) {
        console.error("Image deletion error:", error);
      }
    });
  }
};

const removeUploadedFile = (req) => {
  if (req.file && fs.existsSync(req.file.path)) {
    fs.unlink(req.file.path, (error) => {
      if (error) {
        console.error("Temporary image deletion error:", error);
      }
    });
  }
};

// ========================================
// CREATE PRODUCT
// POST /products
// OWNER ONLY
// ========================================

router.post(
  "/",
  authenticate,
  requireOwner,
  upload.single("image"),
  async (req, res) => {
    try {
      const validationError = validateProduct(req.body);

      if (validationError) {
        removeUploadedFile(req);

        return res.status(400).json({
          success: false,
          message: validationError
        });
      }

      const product = await Product.create({
        description: String(req.body.description).trim(),
        category: String(req.body.category).trim(),
        size: String(req.body.size).trim(),
        color: String(req.body.color).trim(),

        purchasePrice: Number(req.body.purchasePrice),
        salesPrice: Number(req.body.salesPrice),
        stockQuantity: Number(req.body.stockQuantity),

        imageUrl: getImageUrl(req.file?.filename),

        // Product belongs to the owner.
        userId: req.user.id
      });

      const sku = generateSKU(product);

      await product.update({ sku });

      return res.status(201).json({
        success: true,
        message: "Product added successfully.",
        product
      });
    } catch (error) {
      console.error("Create product error:", error);
      removeUploadedFile(req);

      return res.status(500).json({
        success: false,
        message: "Failed to create product.",
        error: error.message
      });
    }
  }
);

// ========================================
// GET ALL PRODUCTS FOR OWNER AND SHOPKEEPER
// GET /products
// ========================================

router.get("/", authenticate, async (req, res) => {
  try {
    const ownerId = await getOwnerId(req);

    if (!ownerId) {
      return res.status(403).json({
        success: false,
        message: "Your account is not linked to an owner."
      });
    }

    const products = await Product.findAll({
      where: {
        userId: ownerId
      },
      order: [["createdAt", "DESC"]]
    });

    return res.status(200).json({
      success: true,
      count: products.length,
      products
    });
  } catch (error) {
    console.error("Fetch products error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch products.",
      error: error.message
    });
  }
});

// ========================================
// GET PRODUCT BY ID
// GET /products/product/:id
// OWNER AND THEIR SHOPKEEPER
// ========================================

router.get("/product/:id", authenticate, async (req, res) => {
  try {
    const ownerId = await getOwnerId(req);

    if (!ownerId) {
      return res.status(403).json({
        success: false,
        message: "Your account is not linked to an owner."
      });
    }

    const product = await Product.findOne({
      where: {
        id: req.params.id,
        userId: ownerId
      }
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found."
      });
    }

    return res.status(200).json({
      success: true,
      product
    });
  } catch (error) {
    console.error("Get product error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch product.",
      error: error.message
    });
  }
});

// ========================================
// UPDATE PRODUCT
// PUT /products/product/:id
// OWNER ONLY
// ========================================

router.put(
  "/product/:id",
  authenticate,
  requireOwner,
  upload.single("image"),
  async (req, res) => {
    try {
      const product = await Product.findOne({
        where: {
          id: req.params.id,
          userId: req.user.id
        }
      });

      if (!product) {
        removeUploadedFile(req);

        return res.status(404).json({
          success: false,
          message: "Product not found."
        });
      }

      const oldImageUrl = product.imageUrl;

      const updatedData = {
        description: req.body.description ?? product.description,
        category: req.body.category ?? product.category,
        size: req.body.size ?? product.size,
        color: req.body.color ?? product.color,

        purchasePrice:
          req.body.purchasePrice !== undefined
            ? req.body.purchasePrice
            : product.purchasePrice,

        salesPrice:
          req.body.salesPrice !== undefined
            ? req.body.salesPrice
            : product.salesPrice,

        stockQuantity:
          req.body.stockQuantity !== undefined
            ? req.body.stockQuantity
            : product.stockQuantity
      };

      const validationError = validateProduct(updatedData);

      if (validationError) {
        removeUploadedFile(req);

        return res.status(400).json({
          success: false,
          message: validationError
        });
      }

      const newImageUrl = req.file
        ? getImageUrl(req.file.filename)
        : product.imageUrl;

      const skuChanged =
        updatedData.category !== product.category ||
        updatedData.size !== product.size ||
        updatedData.color !== product.color;

      const newSKU = skuChanged
        ? generateSKU({
            id: product.id,
            category: updatedData.category,
            size: updatedData.size,
            color: updatedData.color
          })
        : product.sku;

      await product.update({
        description: String(updatedData.description).trim(),
        category: String(updatedData.category).trim(),
        size: String(updatedData.size).trim(),
        color: String(updatedData.color).trim(),

        purchasePrice: Number(updatedData.purchasePrice),
        salesPrice: Number(updatedData.salesPrice),
        stockQuantity: Number(updatedData.stockQuantity),

        imageUrl: newImageUrl,
        sku: newSKU
      });

      // Delete the previous image only after a successful update.
      if (req.file && oldImageUrl) {
        deleteImageFile(oldImageUrl);
      }

      return res.status(200).json({
        success: true,
        message: "Product updated successfully.",
        product
      });
    } catch (error) {
      console.error("Update product error:", error);
      removeUploadedFile(req);

      return res.status(500).json({
        success: false,
        message: "Failed to update product.",
        error: error.message
      });
    }
  }
);

// ========================================
// DELETE PRODUCT
// DELETE /products/product/:id
// OWNER ONLY
// ========================================

router.delete(
  "/product/:id",
  authenticate,
  requireOwner,
  async (req, res) => {
    try {
      const product = await Product.findOne({
        where: {
          id: req.params.id,
          userId: req.user.id
        }
      });

      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Product not found."
        });
      }

      const oldImageUrl = product.imageUrl;

      await product.destroy();

      deleteImageFile(oldImageUrl);

      return res.status(200).json({
        success: true,
        message: "Product deleted successfully."
      });
    } catch (error) {
      console.error("Delete product error:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to delete product.",
        error: error.message
      });
    }
  }
);

// ========================================
// MULTER ERROR HANDLER
// ========================================

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({
      success: false,
      message:
        err.code === "LIMIT_FILE_SIZE"
          ? "Image must not exceed 5MB."
          : err.message
    });
  }

  if (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }

  next();
});

module.exports = router;