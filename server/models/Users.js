
module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define("User", {
    firstName: {
      type: DataTypes.STRING,
      allowNull: false
    },

    lastName: {
      type: DataTypes.STRING,
      allowNull: false
    },

    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true
    },

    phoneNumber: {
      type: DataTypes.STRING,
      allowNull: false
    },

    password: {
      type: DataTypes.STRING,
      allowNull: false
    },

    role: {
      type: DataTypes.ENUM("owner", "shopkeeper"),
      allowNull: false
    },

    ownerId: {
      type: DataTypes.INTEGER,
      allowNull: true
    },

    // Shopkeeper account status
    status: {
      type: DataTypes.ENUM("active", "inactive"),
      allowNull: false,
      defaultValue: "active"
    },

    // Password recovery OTP fields
    resetOtpHash: {
      type: DataTypes.STRING(64),
      allowNull: true
    },

    resetOtpExpires: {
      type: DataTypes.DATE,
      allowNull: true
    },

    resetOtpAttempts: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },

    // Password recovery token fields
    resetTokenHash: {
      type: DataTypes.STRING(64),
      allowNull: true
    },

    resetTokenExpires: {
      type: DataTypes.DATE,
      allowNull: true
    }
  });

  User.associate = (models) => {

    // One owner has many shopkeepers
    User.hasMany(models.User, {
      foreignKey: "ownerId",
      as: "shopkeepers"
    });

    // Shopkeeper belongs to one owner
    User.belongsTo(models.User, {
      foreignKey: "ownerId",
      as: "owner"
    });

    // Owner products
    User.hasMany(models.Product, {
      foreignKey: "userId",
      as: "products"
    });

    // Shopkeeper sales
    User.hasMany(models.Sale, {
      foreignKey: "shopkeeperId",
      as: "sales"
    });

  };

  return User;
};
