
module.exports = (sequelize, DataTypes) => {
  const Expense = sequelize.define(
    "Expense",
    {
      id: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      title: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: {
          notEmpty: true,
          len: [2, 150],
        },
      },

      category: {
        type: DataTypes.STRING(100),
        allowNull: false,
        defaultValue: "Other",
      },

      amount: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        validate: {
          isDecimal: true,
          min: 0.01,
        },
      },

      paymentMethod: {
        type: DataTypes.STRING(50),
        allowNull: false,
        defaultValue: "Cash",
      },

      expenseDate: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      ownerId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "Users",
          key: "id",
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    },
    {
      tableName: "Expenses",
      timestamps: true,
      indexes: [
        {
          fields: ["ownerId"],
        },
        {
          fields: ["expenseDate"],
        },
        {
          fields: ["category"],
        },
      ],
    }
  );

  Expense.associate = (models) => {
    if (models.User) {
      Expense.belongsTo(models.User, {
        foreignKey: "ownerId",
        as: "owner",
      });
    }
  };

  return Expense;
};
