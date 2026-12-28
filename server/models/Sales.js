
module.exports = (sequelize, DataTypes) => {
  const Sale = sequelize.define(
    "Sale",
    {
      quantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: {
          min: 1
        }
      },

      unitBuyPrice: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: {
          min: 0
        }
      },

      unitSellPrice: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: {
          min: 0
        }
      },

      totalPrice: {
        type: DataTypes.FLOAT,
        allowNull: false,
        validate: {
          min: 0
        }
      },

      profit: {
        type: DataTypes.FLOAT,
        allowNull: false
      },

      productId: {
        type: DataTypes.INTEGER,
        allowNull: false
      },

      shopkeeperId: {
        type: DataTypes.INTEGER,
        allowNull: false
      }
    },
    {
      tableName: "Sales",
      timestamps: true
    }
  );

  // ================= ASSOCIATIONS =================
  Sale.associate = (models) => {
    Sale.belongsTo(models.Product, {
      foreignKey: "productId"
    });

    Sale.belongsTo(models.User, {
      foreignKey: "shopkeeperId"
    });
  };

  return Sale;
};
