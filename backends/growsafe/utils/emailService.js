const nodemailer = require('nodemailer');
const transporter = nodemailer.createTransport({
    service:'gmail',
    auth:{
        user: process.env.EMAIL_USER ,
        pass: process.env.EMAIL_Pass
    }
});

const sendEmail = async (mailOptions) =>{
    try{
        await transporter.sendMail({
            from:process.env.EMAIL_USER,
            ...mailOptions
        });
        console.log('Email sent successfully');

    }catch(error){
        console.error('Error sending email:',error);
        throw error ; 
    }
};

module.exports = sendEmail;