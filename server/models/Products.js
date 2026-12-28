
module.exports = (sequelize, DataTypes) => {
  const Product = sequelize.define(
    "Product",
    {
      sku: {
        type: DataTypes.STRING(100),
        allowNull: true,
        unique: true
      },

      description: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: {
          notEmpty: {
            msg: "Product description is required"
          }
        }
      },

      category: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: {
          notEmpty: {
            msg: "Product category is required"
          }
        }
      },

      size: {
        type: DataTypes.STRING(30),
        allowNull: false
      },

      color: {
        type: DataTypes.STRING(50),
        allowNull: false
      },

      purchasePrice: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: {
          min: {
            args: [0],
            msg: "Purchase price cannot be negative"
          },
          isDecimal: {
            msg: "Purchase price must be a valid number"
          }
        }
      },

      salesPrice: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: {
          min: {
            args: [0],
            msg: "Sales price cannot be negative"
          },
          isDecimal: {
            msg: "Sales price must be a valid number"
          }
        }
      },

      stockQuantity: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0,
        validate: {
          min: {
            args: [0],
            msg: "Stock quantity cannot be negative"
          },
          isInt: {
            msg: "Stock quantity must be a whole number"
          }
        }
      },

      imageUrl: {
        type: DataTypes.STRING(255),
        allowNull: true
      },

      // The owner who created this product
      userId: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: {
          model: "Users",
          key: "id"
        },
        onUpdate: "CASCADE",
        onDelete: "CASCADE"
      }
    },
    {
      tableName: "Products",
      timestamps: true,

      indexes: [
        {
          fields: ["userId"]
        },
        {
          fields: ["category"]
        },
        {
          fields: ["sku"],
          unique: true
        }
      ]
    }
  );

  // Relationships
  Product.associate = (models) => {
    // Every product belongs to the owner who created it
    Product.belongsTo(models.User, {
      foreignKey: "userId",
      as: "owner"
    });

    // A product can have many sales
    Product.hasMany(models.Sale, {
      foreignKey: "productId",
      as: "sales"
    });
  };

  return Product;
};
