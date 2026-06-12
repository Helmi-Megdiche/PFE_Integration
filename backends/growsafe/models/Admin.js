const {DataTypes}=require("sequelize");
const sequelize=require('../config/db');

const Admin = sequelize.define("Admin",{
    idAdmin:{
        type:DataTypes.INTEGER,
        autoIncrement:true,
        primaryKey:true,
    },
    nom:{
        type:DataTypes.STRING,
        allowNull:false
    },
    prenom:{
        type:DataTypes.STRING,
        allowNull:false
    },
    motpasse:{
        type:DataTypes.STRING,
        allowNull:false,
    },
    email:{
        type:DataTypes.STRING,
        allowNull:false,
        unique:true,
        validate:{
            isEmail:true,
        }
    },
    telephone:{
        type:DataTypes.STRING,
        allowNull:false,
    }
},{
    timestamps:true,
});
module.exports=Admin;