
const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");

const { Expense, User } = require("../models");

// ========================================
// AUTHENTICATION AND OWNER AUTHORIZATION
// ========================================
const authenticateOwner = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const userId =
      decoded.id ||
      decoded.userId ||
      decoded.user_id ||
      decoded.sub;

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: "Invalid authentication token.",
      });
    }

    const user = await User.findByPk(userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    if (user.role !== "owner") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only owners can manage expenses.",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    console.error("Expense authentication error:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired authentication token.",
    });
  }
};

// ========================================
// VALIDATE EXPENSE DATA
// ========================================
const validateExpense = (data) => {
  const {
    title,
    category,
    amount,
    paymentMethod,
    expenseDate,
    description,
  } = data;

  if (!title || typeof title !== "string" || title.trim().length < 2) {
    return "Expense title must contain at least 2 characters.";
  }

  if (title.trim().length > 150) {
    return "Expense title cannot exceed 150 characters.";
  }

  if (
    amount === undefined ||
    amount === null ||
    amount === "" ||
    !Number.isFinite(Number(amount)) ||
    Number(amount) <= 0
  ) {
    return "Please enter a valid expense amount greater than zero.";
  }

  if (category !== undefined &&
      (typeof category !== "string" || !category.trim())) {
    return "Please enter a valid expense category.";
  }

  if (
    paymentMethod !== undefined &&
    (typeof paymentMethod !== "string" || !paymentMethod.trim())
  ) {
    return "Please enter a valid payment method.";
  }

  if (
    !expenseDate ||
    !/^\d{4}-\d{2}-\d{2}$/.test(expenseDate) ||
    Number.isNaN(Date.parse(`${expenseDate}T00:00:00Z`)) ||
    new Date(`${expenseDate}T00:00:00Z`).toISOString().slice(0, 10) !== expenseDate
  ) {
    return "Please provide a valid expense date in YYYY-MM-DD format.";
  }

  if (
    description !== undefined &&
    description !== null &&
    (typeof description !== "string" || description.length > 1000)
  ) {
    return "Description cannot exceed 1000 characters.";
  }

  return null;
};

// ========================================
// GET ALL OWNER EXPENSES
// GET /expenses
// ========================================
router.get("/", authenticateOwner, async (req, res) => {
  try {
    const expenses = await Expense.findAll({
      where: {
        ownerId: req.user.id,
      },
      order: [
        ["expenseDate", "DESC"],
        ["createdAt", "DESC"],
      ],
    });

    return res.status(200).json({
      success: true,
      count: expenses.length,
      expenses,
    });
  } catch (error) {
    console.error("GET expenses error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch expenses.",
    });
  }
});

// ========================================
// CREATE NEW EXPENSE
// POST /expenses
// ========================================
router.post("/", authenticateOwner, async (req, res) => {
  try {
    const validationError = validateExpense(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const {
      title,
      category,
      amount,
      paymentMethod,
      expenseDate,
      description,
    } = req.body;

    const expense = await Expense.create({
      title: title.trim(),
      category: category?.trim() || "Other",
      amount: Number(amount),
      paymentMethod: paymentMethod?.trim() || "Cash",
      expenseDate,
      description: description?.trim() || null,

      // Always use the authenticated owner's ID.
      // Never accept ownerId from the request body.
      ownerId: req.user.id,
    });

    return res.status(201).json({
      success: true,
      message: "Expense created successfully.",
      expense,
    });
  } catch (error) {
    console.error("CREATE expense error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create expense.",
      error: process.env.NODE_ENV === "development"
        ? error.message
        : undefined,
    });
  }
});

// ========================================
// UPDATE EXPENSE
// PUT /expenses/:id
// ========================================
router.put("/:id", authenticateOwner, async (req, res) => {
  try {
    const { id } = req.params;

    const expense = await Expense.findOne({
      where: {
        id,
        ownerId: req.user.id,
      },
    });

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
    }

    const validationError = validateExpense(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const {
      title,
      category,
      amount,
      paymentMethod,
      expenseDate,
      description,
    } = req.body;

    await expense.update({
      title: title.trim(),
      category: category?.trim() || "Other",
      amount: Number(amount),
      paymentMethod: paymentMethod?.trim() || "Cash",
      expenseDate,
      description: description?.trim() || null,
    });

    return res.status(200).json({
      success: true,
      message: "Expense updated successfully.",
      expense,
    });
  } catch (error) {
    console.error("UPDATE expense error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update expense.",
    });
  }
});

// ========================================
// DELETE EXPENSE
// DELETE /expenses/:id
// ========================================
router.delete("/:id", authenticateOwner, async (req, res) => {
  try {
    const { id } = req.params;

    const expense = await Expense.findOne({
      where: {
        id,
        ownerId: req.user.id,
      },
    });

    if (!expense) {
      return res.status(404).json({
        success: false,
        message: "Expense not found.",
      });
    }

    await expense.destroy();

    return res.status(200).json({
      success: true,
      message: "Expense deleted successfully.",
    });
  } catch (error) {
    console.error("DELETE expense error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete expense.",
    });
  }
});

module.exports = router;
