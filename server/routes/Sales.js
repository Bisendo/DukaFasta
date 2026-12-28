
const express = require("express");
const router = express.Router();

const {
  Sale,
  Product,
  User,
  sequelize
} = require("../models");

// =====================================================
// CREATE SALE
// =====================================================

router.post("/", async (req, res) => {
  let transaction;

  try {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity);
    const shopkeeperId = Number(req.body.shopkeeperId);

    if (
      !Number.isInteger(productId) ||
      productId <= 0 ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(shopkeeperId) ||
      shopkeeperId <= 0
    ) {
      return res.status(400).json({
        message: "Valid productId, quantity and shopkeeperId are required."
      });
    }

    transaction = await sequelize.transaction();

    const product = await Product.findByPk(productId, {
      transaction,
      lock: transaction.LOCK.UPDATE
    });

    if (!product) {
      await transaction.rollback();

      return res.status(404).json({
        message: "Product not found."
      });
    }

    const availableStock = Number(product.stockQuantity);
    const unitBuyPrice = Number(product.purchasePrice);
    const unitSellPrice = Number(product.salesPrice);

    if (
      !Number.isFinite(availableStock) ||
      !Number.isFinite(unitBuyPrice) ||
      !Number.isFinite(unitSellPrice)
    ) {
      await transaction.rollback();

      return res.status(400).json({
        message: "Product stock or prices are invalid."
      });
    }

    if (quantity > availableStock) {
      await transaction.rollback();

      return res.status(400).json({
        message: `Not enough stock. Available stock: ${availableStock}.`
      });
    }

    const totalPrice = unitSellPrice * quantity;
    const totalCost = unitBuyPrice * quantity;
    const profit = totalPrice - totalCost;

    const sale = await Sale.create(
      {
        productId,
        quantity,
        shopkeeperId,
        unitBuyPrice,
        unitSellPrice,
        totalPrice,
        profit
      },
      { transaction }
    );

    const remainingStock = availableStock - quantity;

    await product.update(
      { stockQuantity: remainingStock },
      { transaction }
    );

    await transaction.commit();

    return res.status(201).json({
      message: "Sale created successfully.",
      sale,
      remainingStock
    });

  } catch (error) {
    if (transaction && !transaction.finished) {
      await transaction.rollback();
    }

    console.error("Error creating sale:", error);

    return res.status(500).json({
      message: "Failed to create sale.",
      error: error.message
    });
  }
});

// =====================================================
// GET SALES BY OWNER
// GET /sales/owner/:ownerId
// =====================================================

router.get("/owner/:ownerId", async (req, res) => {
  try {
    const ownerId = Number(req.params.ownerId);

    if (!Number.isInteger(ownerId) || ownerId <= 0) {
      return res.status(400).json({
        message: "Invalid owner ID."
      });
    }

    const sales = await Sale.findAll({
      include: [
        {
          model: Product,
          where: {
            userId: ownerId
          },
          required: true
        },
        {
          model: User,
          required: false,
          attributes: [
            "id",
            "firstName",
            "lastName",
            "email",
            "role"
          ]
        }
      ],
      order: [["createdAt", "DESC"]]
    });

    return res.status(200).json(sales);

  } catch (error) {
    console.error("Error fetching owner sales:", error);

    return res.status(500).json({
      message: "Failed to fetch owner sales.",
      error: error.message
    });
  }
});

// =====================================================
// GET ALL SALES
// =====================================================

router.get("/", async (req, res) => {
  try {
    const sales = await Sale.findAll({
      include: [
        {
          model: Product,
          required: false
        },
        {
          model: User,
          required: false,
          attributes: [
            "id",
            "firstName",
            "lastName",
            "email",
            "role"
          ]
        }
      ],
      order: [["createdAt", "DESC"]]
    });

    return res.status(200).json(sales);

  } catch (error) {
    console.error("Error fetching all sales:", error);

    return res.status(500).json({
      message: "Failed to fetch sales.",
      error: error.message
    });
  }
});

module.exports = router;
