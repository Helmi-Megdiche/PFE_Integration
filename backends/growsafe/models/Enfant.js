const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const Enfant = sequelize.define("Enfant", {
    idenf: {
        type: DataTypes.INTEGER,
        autoIncrement: true,
        primaryKey: true,
    },
    nom: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    prenom: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: true,
        validate: {
            isEmail: true
        }
    },
    image: {
        type: DataTypes.STRING,
        allowNull: true
    },
    motpasse: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    ip: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    uniqueCode: {
        type: DataTypes.STRING,
        allowNull: false,
    },
    idp: {
        type: DataTypes.INTEGER,
        references: {
            model: 'Parents',
            key: 'idp',
        },
        onDelete: "CASCADE",
    },
    score: {
            type: DataTypes.INTEGER,
            allowNull: false,
            defaultValue: 0,
    },
    resetPasswordToken: {
    type: DataTypes.STRING,
    allowNull: true
  },
  resetPasswordCode:{
    type:DataTypes.STRING,
    allowNull:true,
  },
  resetPasswordExpires: {
    type: DataTypes.DATE,
    allowNull: true
  },
}, {
    timestamps: true,
});

module.exports = Enfant;