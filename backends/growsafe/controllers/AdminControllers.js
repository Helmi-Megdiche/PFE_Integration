const Admin = require("../models/Admin");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const {Op} = require("sequelize");
const { error } = require("console");
const { resetPassword } = require("./ParentControllers");

exports.createAdmin=async (req,res)=>{
    try{
        const {nom,prenom,telephone,email,motpasse}=req.body;
        //Validate required fields
        if(!email || !motpasse || !nom){
            return res.status(400).json({error:"Email,motpasse et nom sont requis"})
        }
        const exestingAdmin= await Admin.findOne({where:{email}});
        if(exestingAdmin){
            return res.status(400).json({error:"Email déja utilisé"});
        }
        //Hasher le mot de passe avec bcrypt
        const hashedPassword = await bcrypt.hash(motpasse,10);

        const newAdmin=await Admin.create({
            nom,
            prenom,
            email,
            telephone,
            motpasse:hashedPassword,
        });
        //Generate Jwt token for immediate login after signup
        const token=jwt.sign(
            {idAdmin:newAdmin.idAdmin,email: newAdmin.email},
            process.env.JWT_SECRET || "supersecretkey",
            {expireIn:"1d"}
        )

        //remove password from response
        const adminResponse={ ...newAdmin.toJSON()};
        delete adminResponse.motpasse,
        delete adminResponse.resetPasswordCode;
        delete adminResponse.resetPasswordExpires;
        
        res.status(201).json({
            message:"Admin créé avec succés",
            token,
            admin:adminResponse
        });
    }catch(err){
        console.log("Erreur server :",err);
        res.status(500).json({error:"Erreur server interne"});

    }
};

//Login Admin
exports.loginAdmin = async (req,res)=>{
    try{
        const { email, motpasse } = req.body || {};
        //validate required fields
        if(!email || !motpasse){
            return res.status(400).json({error:"Email et mot de passe sont requis"});

        }
        const admin=await Admin.findOne({where:{email}});
        if(!admin){
            return res.status(404).json({error:"Admin non trouvé"});
        }
        //Vérifier le mot passe avec bcrypt
        const isPasswordValid = await bcrypt.compare(motpasse,admin.motpasse);
        if(!isPasswordValid){
            return res.status(401).json({error:"Mot de passe incorrect "});
        }
        //Générer un token jwt
        const token=jwt.sign(
            {idAdmin:admin.idAdmin , email:admin.email},
            process.env.JWT_SECRET||"supersecretkey",
            {expiresIn:"1d"}
        );
        //Remove password from response 
        const adminResponse={ ...admin.toJSON()};
        delete adminResponse.motpasse;
        delete adminResponse.resetPasswordCode;
        delete adminResponse.resetPasswordExpires;

        res.status(200).json({
            message : "Login réussi",
            token,
            admin:adminResponse
        });


    }catch(err){
        console.error("Erreur Login :",err);
        res.status(500).json({error:"Erreur server interne"});
    }
};

//Update Admin 
exports.updateAdmin = async (req,res)=>{
    try{
        const admin =await Admin.findByPk(req.params.idAdmin);
        if(!admin){
            return res.status(404).json({error:"admin non trouve"});
        }
        const {nom, prenom , email,motpasse,telephone}=req.body;
        //check if email is being changed and if it's alerady taken 
        if(email && email !== admin.email){
            const existingAdmin = await Admin.findOne({where : {email}});
            if(existingAdmin && existingAdmin.idAdmin !== admin.idAdmin){
                return res.status(400).json({error:"Email déja utilisé"});
            }
        }
        const hashedPassword = admin.motpasse;
        if (motpasse){
            if (motpasse.length < 6 ) {
            return res.status(400).json({error:"le mot de passe doit contenir au moins 6 caractéres "});
            }

        }
        await admin.update({
            nom,
            prenom,
            email,
            telephone,
            motpasse:hashedPassword,
        })

        //Remove password from response
        const adminResponse={ ...admin.toJSON()};
        delete adminResponse.motpasse;
        delete adminResponse.resetPasswordCode;
        delete adminResponse.resetPasswordExpires;
        res.status(200).json({
            message:"Admin mis a jour",
                admin:adminResponse
        }) 
        

    }catch(err){
        console.error("update failed :",err);
        res.status(500).json({error:"Erreur sever interne"});
    }
}


////Delete Admin
exports.deleteAdmin = async (req,res)=> {
    try{
        const admin = await Admin.findByPk(req.params.idAdmin);
        if (!admin) return res.status(404).json({error:"Admin non trouvé"});
        await admin.destroy();
        res.json({message:"admin supprimé"});
    }catch(err){
        console.error("erreur delete:",err);
        res.status(500).json({error:err.message})
    }
};


//get all admin 
exports.getAllAdmin = async (req,res)=>{
    try {
        const admins= await Admin.findAll({
            attributs:{exclude:['motpasse','resetPasswordCode','resetPasswordExpire']}
        });
        res.status(200).json(admins);

    }catch(err){
        console.error("Erreur get all :",err);
        res.status(500).json({error:err.message});
    }
};