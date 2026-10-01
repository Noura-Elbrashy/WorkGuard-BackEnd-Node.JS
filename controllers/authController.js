// const jwt = require('jsonwebtoken');
// const bcrypt = require('bcryptjs');
// const User = require('../models/User');
// const crypto = require('crypto');
// const nodemailer = require('nodemailer');

// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer');

// const transporter = nodemailer.createTransport({
//   service: 'Gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// exports.loginUser = async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     console.log('Login attempt for email:', email);

//     const user = await User.findOne({ email });
//     if (!user) {
//       console.log('User not found for email:', email);
//       return res.status(400).json({ success: false, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
//     }

//     console.log('User found:', {
//       id: user._id,
//       email: user.email,
//       isActive: user.isActive,
//       role: user.role,
//       passwordSet: user.passwordSet,
//       hasPassword: !!user.password,
//     });

//     if (!user.isActive) {
//       console.log('Account not active for user:', email);
//       return res.status(403).json({ success: false, message: 'الحساب غير مفعل. يرجى تفعيل حسابك عبر رابط التفعيل المرسل إلى بريدك الإلكتروني.' });
//     }

//     if (!user.password) {
//       console.log('No password set for user:', email);
//       return res.status(400).json({ success: false, message: 'كلمة المرور غير مُعينة. يرجى إعادة تعيين كلمة المرور.' });
//     }

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) {
//       console.log('Password mismatch for user:', email);
//       return res.status(400).json({ success: false, message: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
//     }

//     const token = jwt.sign({ userId: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     console.log('Login successful for user:', email);
//     res.json({
//       success: true,
//       message: 'تم تسجيل الدخول بنجاح',
//       token,
//       user: { id: user._id, name: user.name, email: user.email, role: user.role },
//     });
//   } catch (err) {
//     console.error('Login error:', err);
//     res.status(500).json({ success: false, message: 'خطأ في تسجيل الدخول' });
//   }
// };


// exports.registerUser = async (req, res) => {
//   try {
//     const {
//       name,
//       email,
//       role,
//       branches,
//       phone,
//       address,
//       salary,
//       requiredWorkingDays,
//       workingDaysNames,
//       workingHoursPerDay,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate,
//     } = req.body;

//     if (!name || !email) {
//       return res.status(400).json({ message: 'Name and email are required' });
//     }

//     const existingUser = await User.findOne({ email });
//     if (existingUser) {
//       return res.status(400).json({ message: 'User already exists' });
//     }

//     if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
//       return res.status(500).json({ message: 'Email service configuration is missing' });
//     }

//     // إنشاء توكن JWT للتفعيل
//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     const user = await User.create({
//       name,
//       email,
//       role: role || 'staff',
//       branches: branches && Array.isArray(branches) ? branches : [],
//       phone,
//       address,
//       salary: salary ? Number(salary) : undefined,
//       requiredWorkingDays: requiredWorkingDays ? Number(requiredWorkingDays) : undefined,
//       workingDaysNames: workingDaysNames && Array.isArray(workingDaysNames) ? workingDaysNames : undefined,
//       workingHoursPerDay: workingHoursPerDay ? Number(workingHoursPerDay) : undefined,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate: absenceDeductionRate ? Number(absenceDeductionRate) : undefined,
//       activationToken, // تخزين التوكن الأصلي (JWT)
//       activationTokenExpires: Date.now() + 24 * 60 * 60 * 1000, // 24 ساعة
//       isActive: false,
//     });

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const activationUrl = `${baseUrl}/activate/${activationToken}`;

//     console.log('=== DEBUG ACTIVATION LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     console.log('Activation Token:', activationToken);
//     console.log('Complete Activation URL:', activationUrl);
//     console.log('Stored user data:', {
//       email: user.email,
//       activationToken: user.activationToken,
//       activationTokenExpires: user.activationTokenExpires,
//     });
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="rtl" lang="ar">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>تفعيل الحساب - WorkGuard </title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: rtl; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
//           .debug { background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 10px; border-radius: 5px; margin: 20px 0; font-family: monospace; font-size: 12px; }
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>مرحباً بك في WorkGuard</h1>
//           </div>
//           <div class="content">
//             <p>عزيزي/عزيزتي ${name},</p>
//             <p>تم إنشاء حساب جديد لك في نظام WorkGuard HR. لإكمال عملية التسجيل وتفعيل حسابك، يرجى النقر على الرابط أدناه لتعيين كلمة المرور الخاصة بك:</p>
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${activationUrl}" class="button">تفعيل الحساب وتعيين كلمة المرور</a>
//             </div>
//             <div class="debug">
//               <strong>معلومات التصحيح:</strong><br>
//               Base URL: ${baseUrl}<br>
//               Token: ${activationToken}<br>
//               Complete URL: ${activationUrl}<br>
//               Environment: ${process.env.NODE_ENV || 'development'}
//             </div>
//             <div class="warning">
//               <p><strong>تنبيه أمني مهم:</strong></p>
//               <ul>
//                 <li>هذا الرابط صالح لمدة 24 ساعة فقط من وقت إرسال هذا الإيميل</li>
//                 <li>إذا لم تطلب إنشاء هذا الحساب، يرجى تجاهل هذا الإيميل</li>
//                 <li>لا تشارك هذا الرابط مع أي شخص آخر</li>
//               </ul>
//             </div>
//             <p>إذا لم تتمكن من النقر على الرابط، يمكنك نسخ الرابط التالي ولصقه في المتصفح:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${activationUrl}</p>
//           </div>
//           <div class="footer">
//             <p>إذا لم تطلب هذا الحساب، يرجى تجاهل هذا الإيميل.</p>
//             <p>للمساعدة والدعم، يرجى التواصل مع فريق الدعم.</p>
//             <p>شكراً لك،<br>فريق WorkGuard HR</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     try {
//       await transporter.sendMail({
//         from: `"WorkGuard HR" <${process.env.EMAIL_USER}>`,
//         to: email,
//         subject: 'تفعيل حسابك في WorkGuard HR',
//         html: emailHtml,
//         text: `مرحباً ${name}, لتفعيل حسابك في WorkGuard HR، يرجى زيارة الرابط التالي: ${activationUrl}`,
//       });

//       console.log(`Activation email sent to ${email} with URL: ${activationUrl}`);
//       res.json({
//         message: 'User registered successfully. Activation email sent.',
//         user: {
//           _id: user._id,
//           name: user.name,
//           email: user.email,
//           role: user.role,
//           branches: user.branches,
//           activationUrl,
//         },
//       });
//     } catch (emailError) {
//       console.error('Email sending error:', emailError);
//       await User.findByIdAndDelete(user._id);
//       return res.status(500).json({ message: 'Failed to send activation email', error: emailError.message });
//     }
//   } catch (err) {
//     console.error('Register error:', err);
//     res.status(500).json({ message: 'Failed to register', error: err.message });
//   }
// };

// exports.resendActivation = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }
//     if (user.isActive && user.passwordSet) {
//       return res.status(400).json({ message: 'Account already activated' });
//     }
//     if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
//       return res.status(500).json({ message: 'Email service configuration is missing' });
//     }

//     // إنشاء توكن JWT جديد
//     const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
//     user.activationToken = activationToken;
//     user.activationTokenExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 ساعة
//     await user.save();

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const activationUrl = `${baseUrl}/activate/${activationToken}`;

//     console.log('=== DEBUG RESEND ACTIVATION LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     console.log('Activation Token:', activationToken);
//     console.log('Complete Activation URL:', activationUrl);
//     console.log('Stored user data:', {
//       email: user.email,
//       activationToken: user.activationToken,
//       activationTokenExpires: user.activationTokenExpires,
//     });
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="rtl" lang="ar">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>إعادة تفعيل الحساب - WorkGuard HR</title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: rtl; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
//           .debug { background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 10px; border-radius: 5px; margin: 20px 0; font-family: monospace; font-size: 12px; }
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>إعادة تفعيل الحساب</h1>
//           </div>
//           <div class="content">
//             <p>عزيزي/عزيزتي ${user.name},</p>
//             <p>تم إرسال رابط تفعيل جديد لحسابك. يرجى النقر على الرابط أدناه لتفعيل حسابك وتعيين كلمة المرور:</p>
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${activationUrl}" class="button">تفعيل الحساب</a>
//             </div>
           
//             <div class="warning">
//               <p><strong>تنبيه أمني مهم:</strong></p>
//               <ul>
//                 <li>هذا الرابط صالح لمدة 24 ساعة فقط من وقت إرسال هذا الإيميل</li>
//                 <li>إذا لم تطلب إعادة تفعيل الحساب، يرجى تجاهل هذا الإيميل</li>
//                 <li>لا تشارك هذا الرابط مع أي شخص آخر</li>
//               </ul>
//             </div>
//             <p>إذا لم تتمكن من النقر على الرابط، يمكنك نسخ الرابط التالي ولصقه في المتصفح:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${activationUrl}</p>
//           </div>
//           <div class="footer">
//             <p>إذا لم تطلب إعادة تفعيل الحساب، يرجى تجاهل هذا الإيميل.</p>
//             <p>للمساعدة والدعم، يرجى التواصل مع فريق الدعم.</p>
//             <p>شكراً لك،<br>فريق WorkGuard HR</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     await transporter.sendMail({
//       from: `"WorkGuard HR" <${process.env.EMAIL_USER}>`,
//       to: user.email,
//       subject: 'إعادة تفعيل حسابك في WorkGuard HR',
//       html: emailHtml,
//       text: `مرحباً ${user.name}, لتفعيل حسابك في WorkGuard HR، يرجى زيارة الرابط التالي: ${activationUrl}`,
//     });

//     console.log(`Resend activation email sent to ${user.email} with URL: ${activationUrl}`);
//     res.json({ message: 'New activation email sent successfully' });
//   } catch (err) {
//     console.error('Resend activation error:', err);
//     res.status(500).json({ message: 'Failed to resend activation email', error: err.message });
//   }
// };

// exports.getProfile = async (req, res) => {
//   try {
//     const user = await User.findById(req.user.userId)
//       .select('-password')
//       .populate('branches');

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     res.json({
//       _id: user._id,
//       name: user.name,
//       email: user.email,
//       role: user.role,

//       // ✅ حالة الحساب والتوظيف
//       isActive: user.isActive,
//       employmentStatus: user.employmentStatus,
//       employmentStartDate: user.employmentStartDate,

//       // ✅ بيانات الدوام
//       workingDaysNames: user.workingDaysNames,
//       workStartTime: user.workStartTime,
//       workEndTime: user.workEndTime,
//       workingHoursPerDay: user.workingHoursPerDay,

//       // ✅ بيانات إضافية
//       branches: user.branches,
//       salary: user.salary, 
//       feedback: user.feedback,
//     });
//   } catch (err) {
//     console.error('Profile error:', err);
//     res.status(500).json({
//       message: 'Failed to fetch profile',
//       error: err.message
//     });
//   }
// };

// exports.forgotPassword = async (req, res) => {
//   try {
//     const { email } = req.body;
//     if (!email) {
//       return res.status(400).json({ message: 'Email is required' });
//     }
//     const user = await User.findOne({ email });
//     if (!user) {
//       await Log.create({
//         userId: null,
//         action: 'forgotPassword',
//         status: 'failed',
//         reason: 'User not found',
//         ip: req.ip,
//       });
//       return res.status(404).json({ message: 'User not found' });
//     }
//     const resetToken = crypto.randomBytes(20).toString('hex');
//     const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
//     user.resetPasswordToken = hashedToken;
//     user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
//     await user.save();

//     console.log('Stored user data:', {
//       email: user.email,
//       resetPasswordToken: user.resetPasswordToken,
//       resetPasswordExpires: user.resetPasswordExpires,
//       isActive: user.isActive,
//       passwordSet: user.passwordSet,
//     });

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const resetUrl = `${baseUrl}/reset-password/${resetToken}`;

//     console.log('=== DEBUG EMAIL LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     console.log('Reset Token (plain):', resetToken);
//     console.log('Hashed Token:', hashedToken);
//     console.log('Complete Reset URL:', resetUrl);
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="rtl" lang="ar">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>إعادة تعيين كلمة المرور - WorkGuard HR</title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: rtl; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
//           .debug { background-color: #f8f9fa; border: 1px solid #dee2e6; padding: 10px; border-radius: 5px; margin: 20px 0; font-family: monospace; font-size: 12px; }
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>إعادة تعيين كلمة المرور</h1>
//           </div>
//           <div class="content">
//             <p>عزيزي/عزيزتي ${user.name},</p>
//             <p>تم طلب إعادة تعيين كلمة المرور لحسابك في نظام WorkGuard HR. إذا كنت قد طلبت هذا، يرجى النقر على الرابط أدناه لتعيين كلمة مرور جديدة:</p>
            
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${resetUrl}" class="button">إعادة تعيين كلمة المرور</a>
//             </div>
            
//             <div class="debug">
//               <strong>معلومات التصحيح:</strong><br>
//               Base URL: ${baseUrl}<br>
//               Token: ${resetToken}<br>
//               Complete URL: ${resetUrl}<br>
//               Environment: ${process.env.NODE_ENV || 'development'}
//             </div>
            
//             <div class="warning">
//               <p><strong>تنبيه أمني مهم:</strong></p>
//               <ul>
//                 <li>هذا الرابط صالح لمدة ساعة واحدة فقط من وقت إرسال هذا الإيميل</li>
//                 <li>إذا لم تطلب إعادة تعيين كلمة المرور، يرجى تجاهل هذا الإيميل</li>
//                 <li>لا تشارك هذا الرابط مع أي شخص آخر</li>
//               </ul>
//             </div>
            
//             <p>إذا لم تتمكن من النقر على الرابط، يمكنك نسخ الرابط التالي ولصقه في المتصفح:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${resetUrl}</p>
//           </div>
          
//           <div class="footer">
//             <p>إذا لم تطلب إعادة تعيين كلمة المرور، يرجى تجاهل هذا الإيميل وستبقى كلمة المرور الحالية كما هي.</p>
//             <p>للمساعدة والدعم، يرجى التواصل مع فريق الدعم.</p>
//             <p>شكراً لك،<br>فريق WorkGuard HR</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     await transporter.sendMail({
//       from: `"WorkGuard HR" <${process.env.EMAIL_USER}>`,
//       to: user.email,
//       subject: 'إعادة تعيين كلمة المرور - WorkGuard HR',
//       html: emailHtml,
//       text: `عزيزي ${user.name}, لإعادة تعيين كلمة المرور الخاصة بك في WorkGuard HR، يرجى زيارة الرابط التالي: ${resetUrl}. هذا الرابط صالح لمدة ساعة واحدة فقط.`,
//     });

//     await Log.create({
//       userId: user._id,
//       action: 'forgotPassword',
//       status: 'success',
//       ip: req.ip,
//     });

//     console.log(`Password reset email sent to ${user.email} with URL: ${resetUrl}`);

//     res.json({
//       message: 'Password reset email sent',
//       debugInfo: {
//         resetUrl,
//         token: resetToken,
//         baseUrl,
//       },
//     });
//   } catch (err) {
//     console.error('Forgot password error:', err);
//     await Log.create({
//       userId: null,
//       action: 'forgotPassword',
//       status: 'error',
//       reason: err.message,
//       ip: req.ip,
//     });
//     res.status(500).json({ message: 'Failed to send reset email', error: err.message });
//   }
// };

// exports.verifyResetToken = async (req, res) => {
//   try {
//     const { token } = req.params;
//     const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
//     console.log('Verifying token:', { plainToken: token, hashedToken });

//     const user = await User.findOne({
//       resetPasswordToken: hashedToken,
//       resetPasswordExpires: { $gt: Date.now() },
//     });

//     if (!user) {
//       console.log('No user found for hashed token:', hashedToken);
//       return res.status(400).json({ message: 'Invalid or expired reset token' });
//     }

//     console.log('Token verified successfully for user:', user.email);
//     res.json({
//       message: 'Token is valid',
//       user: {
//         name: user.name,
//         email: user.email,
//       },
//     });
//   } catch (err) {
//     console.error('Verify reset token error:', err);
//     res.status(500).json({ message: 'Failed to verify token', error: err.message });
//   }
// };

// exports.resetPassword = async (req, res) => {
//   try {
//     const { token, password } = req.body;
//     if (!token || !password) {
//       return res.status(400).json({ message: 'Token and password are required' });
//     }
//     const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
//     console.log('Resetting password with token:', { plainToken: token, hashedToken });

//     const user = await User.findOne({
//       resetPasswordToken: hashedToken,
//       resetPasswordExpires: { $gt: Date.now() },
//     });
//     if (!user) {
//       console.log('No user found for hashed token:', hashedToken);
//       await Log.create({
//         userId: null,
//         action: 'resetPassword',
//         status: 'failed',
//         reason: 'Invalid or expired token',
//         ip: req.ip,
//       });
//       return res.status(400).json({ message: 'Invalid or expired reset token' });
//     }

//     user.password = password; // Will be hashed by pre-save hook
//     user.isActive = true;
//     user.passwordSet = true;
//     user.resetPasswordToken = undefined;
//     user.resetPasswordExpires = undefined;
//     await user.save();

//     console.log('Password reset successfully for user:', user.email, {
//       isActive: user.isActive,
//       passwordSet: user.passwordSet,
//       hasPassword: !!user.password,
//     });

//     await Log.create({
//       userId: user._id,
//       action: 'resetPassword',
//       status: 'success',
//       ip: req.ip,
//     });

//     res.json({ message: 'Password reset successfully' });
//   } catch (err) {
//     console.error('Reset password error:', err);
//     await Log.create({
//       userId: null,
//       action: 'resetPassword',
//       status: 'error',
//       reason: err.message,
//       ip: req.ip,
//     });
//     res.status(500).json({ message: 'Failed to reset password', error: err.message });
//   }
// };

// //===========================trans en=========================================================================

// const jwt = require('jsonwebtoken');
// const bcrypt = require('bcryptjs');
// const User = require('../models/User');
// const crypto = require('crypto');
// const nodemailer = require('nodemailer');
// const user=require('../models/User');
// const Log = require('../models/Log');
// const { sendAlert } = require('../config/nodemailer');

// const transporter = nodemailer.createTransport({
//   service: 'Gmail',
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// exports.loginUser = async (req, res) => {
//   try {
//     const { email, password } = req.body;

//     console.log('Login attempt for email:', email);

//     const user = await User.findOne({ email });
//     if (!user) {
//       console.log('User not found for email:', email);
//       return res.status(400).json({ success: false, message: 'Email or password is incorrect' });
//     }

//     console.log('User found:', {
//       id: user._id,
//       email: user.email,
//       isActive: user.isActive,
//       role: user.role,
//       passwordSet: user.passwordSet,
//       hasPassword: !!user.password,
//     });

//     if (!user.isActive) {
//       console.log('Account not active for user:', email);
//       return res.status(403).json({ success: false, message: 'Account is not activated. Please activate your account via the activation link sent to your email.' });
//     }

//     const lastEmployment = user.employmentHistory?.at(-1);

// if (!lastEmployment || lastEmployment.status !== 'active') {
//   return res.status(403).json({
//     success: false,
//     message: 'Your employment is no longer active. Please contact administration.'
//   });
// }

//     if (!user.password) {
//       console.log('No password set for user:', email);
//       return res.status(400).json({ success: false, message: 'Password is not set. Please reset your password.' });
//     }

//     const isMatch = await bcrypt.compare(password, user.password);
//     if (!isMatch) {
//       console.log('Password mismatch for user:', email);
//       return res.status(400).json({ success: false, message: 'Email or password is incorrect' });
//     }

//     const token = jwt.sign({ userId: user._id, 
//       tenantId: user.tenantId,
//       role: user.role, adminScope: user.adminScope || { type: 'GLOBAL', branches: [] } }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     console.log('Login successful for user:', email);
//     res.json({
//       success: true,
//       message: 'Login successful',
//       token,
//       user: { id: user._id, name: user.name, email: user.email, role: user.role ,adminScope: user.adminScope || null},
//     });
//   } catch (err) {
//     console.error('Login error:', err);
//     res.status(500).json({ success: false, message: 'Login error' });
//   }
// };


// exports.registerUser = async (req, res) => {
//   try {
//     const {
//       name,
//       email,
//       role,
//       branches,
//       phone,
//       address,
//       salary,
//       requiredWorkingDays,
//       workingDaysNames,
//       workingHoursPerDay,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate,
//     } = req.body;

//     if (!name || !email) {
//       return res.status(400).json({ message: 'Name and email are required' });
//     }

//     const existingUser = await User.findOne({ email });
//     if (existingUser) {
//       return res.status(400).json({ message: 'User already exists' });
//     }

//     if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
//       return res.status(500).json({ message: 'Email service configuration is missing' });
//     }

//     // Create JWT token for activation
//     const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '1d' });

//     const user = await User.create({
//       name,
//       email,
//       role: role || 'staff',
//       branches: branches && Array.isArray(branches) ? branches : [],
//       phone,
//       address,
//       salary: salary ? Number(salary) : undefined,
//       requiredWorkingDays: requiredWorkingDays ? Number(requiredWorkingDays) : undefined,
//       workingDaysNames: workingDaysNames && Array.isArray(workingDaysNames) ? workingDaysNames : undefined,
//       workingHoursPerDay: workingHoursPerDay ? Number(workingHoursPerDay) : undefined,
//       workStartTime,
//       workEndTime,
//       absenceDeductionRate: absenceDeductionRate ? Number(absenceDeductionRate) : undefined,
//       activationToken, // Store original token (JWT)
//       activationTokenExpires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
//       isActive: false,
//     });

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const activationUrl = `${baseUrl}/activate/${activationToken}`;

//     console.log('=== DEBUG ACTIVATION LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     // console.log('Activation Token:', activationToken);
//     console.log('Complete Activation URL:', activationUrl);
//     console.log('Stored user data:', {
//       email: user.email,
//       activationToken: user.activationToken,
//       activationTokenExpires: user.activationTokenExpires,
//     });
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="ltr" lang="en">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>Account Activation - WorkGuard </title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: ltr; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
        
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>Welcome to WorkGuard</h1>
//           </div>
//           <div class="content">
//             <p>Dear ${name},</p>
//             <p>A new account has been created for you in the WorkGuard system. To complete the registration process and activate your account, please click the link below to set your password:</p>
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${activationUrl}" class="button">Activate Account and Set Password</a>
//             </div>
         
//             <div class="warning">
//               <p><strong>Important Security Notice:</strong></p>
//               <ul>
//                 <li>This link is valid for 24 hours only from the time this email was sent</li>
//                 <li>If you did not request this account, please ignore this email</li>
//                 <li>Do not share this link with anyone else</li>
//               </ul>
//             </div>
//             <p>If you cannot click the link, you can copy and paste the following link into your browser:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${activationUrl}</p>
//           </div>
//           <div class="footer">
//             <p>If you did not request this account, please ignore this email.</p>
//             <p>For help and support, please contact the support team.</p>
//             <p>Thank you,<br>WorkGuard Team</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     try {
//       await transporter.sendMail({
//         from: `"WorkGuard" <${process.env.EMAIL_USER}>`,
//         to: email,
//         subject: 'Activate Your Account in WorkGuard',
//         html: emailHtml,
//         text: `Hello ${name}, to activate your account in WorkGuard, please visit the following link: ${activationUrl}`,
//       });

//       console.log(`Activation email sent to ${email} with URL: ${activationUrl}`);
//       res.json({
//         message: 'User registered successfully. Activation email sent.',
//         user: {
//           _id: user._id,
//           name: user.name,
//           email: user.email,
//           role: user.role,
//           branches: user.branches,
//           // activationUrl,
//         },
//       });
//     } catch (emailError) {
//       console.error('Email sending error:', emailError);
//       await User.findByIdAndDelete(user._id);
//       return res.status(500).json({ message: 'Failed to send activation email', error: emailError.message });
//     }
//   } catch (err) {
//     console.error('Register error:', err);
//     res.status(500).json({ message: 'Failed to register' });
//   }
// };

// exports.resendActivation = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const user = await User.findById(userId);
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }
//     if (user.isActive && user.passwordSet) {
//       return res.status(400).json({ message: 'Account already activated' });
//     }
//     if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
//       return res.status(500).json({ message: 'Email service configuration is missing' });
//     }

//     // Create new JWT token
//     const activationToken = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '1d' });
//     user.activationToken = activationToken;
//     user.activationTokenExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
//     await user.save();

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const activationUrl = `${baseUrl}/activate/${activationToken}`;

//     console.log('=== DEBUG RESEND ACTIVATION LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     // console.log('Activation Token:', activationToken);
//     console.log('Complete Activation URL:', activationUrl);
//     console.log('Stored user data:', {
//       email: user.email,
//       activationToken: user.activationToken,
//       activationTokenExpires: user.activationTokenExpires,
//     });
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="ltr" lang="en">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>Resend Account Activation - WorkGuard</title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: ltr; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
          
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>Resend Account Activation</h1>
//           </div>
//           <div class="content">
//             <p>Dear ${user.name},</p>
//             <p>A new activation link has been sent for your account. Please click the link below to activate your account and set your password:</p>
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${activationUrl}" class="button">Activate Account</a>
//             </div>
           
//             <div class="warning">
//               <p><strong>Important Security Notice:</strong></p>
//               <ul>
//                 <li>This link is valid for 24 hours only from the time this email was sent</li>
//                 <li>If you did not request account reactivation, please ignore this email</li>
//                 <li>Do not share this link with anyone else</li>
//               </ul>
//             </div>
//             <p>If you cannot click the link, you can copy and paste the following link into your browser:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${activationUrl}</p>
//           </div>
//           <div class="footer">
//             <p>If you did not request account reactivation, please ignore this email.</p>
//             <p>For help and support, please contact the support team.</p>
//             <p>Thank you,<br>WorkGuard Team</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     await transporter.sendMail({
//       from: `"WorkGuard" <${process.env.EMAIL_USER}>`,
//       to: user.email,
//       subject: 'Reactivate Your Account in WorkGuard',
//       html: emailHtml,
//       text: `Hello ${user.name}, to activate your account in WorkGuard, please visit the following link: ${activationUrl}`,
//     });

//     console.log(`Resend activation email sent to ${user.email} with URL: ${activationUrl}`);
//     res.json({ message: 'New activation email sent successfully' });
//   } catch (err) {
//     console.error('Resend activation error:', err);
//     res.status(500).json({ message: 'Failed to resend activation email'});
//   }
// };

// exports.getProfile = async (req, res) => {
//   try {
//     // const user = await User.findById(req.user.userId)
//     const user = await User.findById(req.user._id)
//       .select('-password')
//       .populate('branches');

//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // ✅ current employment
//     const currentEmployment = user.employmentHistory?.at(-1);
//     const employmentStatus = currentEmployment?.status || null;
//     const employmentStartDate = currentEmployment?.startDate || null;

//     res.json({
//       _id: user._id,
//       name: user.name,
//       email: user.email,
//       role: user.role,

//       // ✅ Account and employment status
//       isActive: user.isActive,
//       employmentStatus,
//       employmentStartDate: user.employmentStartDate,

//       // ✅ Work schedule data
//       workingDaysNames: user.workingDaysNames,
//       workStartTime: user.workStartTime,
//       workEndTime: user.workEndTime,
//       workingHoursPerDay: user.workingHoursPerDay,

//       // ✅ Additional data
//       branches: user.branches,
//       salary:req.user.role === 'admin' ? user.salary : undefined,
//       //  user.salary,
//         // Frontend already hides it if not admin
//       feedback: user.feedback,
//     });
//   } catch (err) {
//     console.error('Profile error:', err);
//     res.status(500).json({
//       message: 'Failed to fetch profile'
//     });
//   }
// };

// exports.forgotPassword = async (req, res) => {
//   try {
//     const { email } = req.body;
//     if (!email) {
//       return res.status(400).json({ message: 'Email is required' });
//     }
//     const user = await User.findOne({ email });
//     if (!user) {
//       await Log.create({
//         userId: null,
//         action: 'forgotPassword',
//         status: 'failed',
//         reason: 'User not found',
//         ip: req.ip,
//       });
//       // return res.status(404).json({ message: 'User not found' });
//         return res.json({ message: 'If this email exists, a reset link has been sent' });

//     }
//     const resetToken = crypto.randomBytes(20).toString('hex');
//     const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
//     user.resetPasswordToken = hashedToken;
//     user.resetPasswordExpires = Date.now() + 60 * 60 * 1000; // 1 hour
//     await user.save();

//     console.log('Stored user data:', {
//       email: user.email,
//       resetPasswordToken: user.resetPasswordToken,
//       resetPasswordExpires: user.resetPasswordExpires,
//       isActive: user.isActive,
//       passwordSet: user.passwordSet,
//     });

//     const baseUrl = process.env.NODE_ENV === 'production'
//       ? process.env.FRONTEND_URL
//       : (process.env.FRONTEND_URL || 'http://localhost:5173');

//     const resetUrl = `${baseUrl}/reset-password/${resetToken}`;

//     console.log('=== DEBUG EMAIL LINK ===');
//     console.log('NODE_ENV:', process.env.NODE_ENV);
//     console.log('FRONTEND_URL:', process.env.FRONTEND_URL);
//     console.log('Base URL:', baseUrl);
//     // console.log('Reset Token (plain):', resetToken);
//     // console.log('Hashed Token:', hashedToken);
//     console.log('Complete Reset URL:', resetUrl);
//     console.log('========================');

//     const emailHtml = `
//       <!DOCTYPE html>
//       <html dir="ltr" lang="en">
//       <head>
//         <meta charset="UTF-8">
//         <meta name="viewport" content="width=device-width, initial-scale=1.0">
//         <title>Password Reset - WorkGuard</title>
//         <style>
//           body { font-family: Arial, sans-serif; direction: ltr; background-color: #f4f4f4; margin: 0; padding: 20px; }
//           .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
//           .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
//           .content { line-height: 1.6; color: #333; }
//           .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
//           .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
//           .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
       
//         </style>
//       </head>
//       <body>
//         <div class="container">
//           <div class="header">
//             <h1>Password Reset</h1>
//           </div>
//           <div class="content">
//             <p>Dear ${user.name},</p>
//             <p>A password reset request has been made for your account in the WorkGuard system. If you requested this, please click the link below to set a new password:</p>
            
//             <div style="text-align: center; margin: 30px 0;">
//               <a href="${resetUrl}" class="button">Reset Password</a>
//             </div>
            
            
//             <div class="warning">
//               <p><strong>Important Security Notice:</strong></p>
//               <ul>
//                 <li>This link is valid for one hour only from the time this email was sent</li>
//                 <li>If you did not request a password reset, please ignore this email</li>
//                 <li>Do not share this link with anyone else</li>
//               </ul>
//             </div>
            
//             <p>If you cannot click the link, you can copy and paste the following link into your browser:</p>
//             <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${resetUrl}</p>
//           </div>
          
//           <div class="footer">
//             <p>If you did not request a password reset, please ignore this email and your current password will remain unchanged.</p>
//             <p>For help and support, please contact the support team.</p>
//             <p>Thank you,<br>WorkGuard Team</p>
//           </div>
//         </div>
//       </body>
//       </html>
//     `;

//     await transporter.sendMail({
//       from: `"WorkGuard" <${process.env.EMAIL_USER}>`,
//       to: user.email,
//       subject: 'Password Reset - WorkGuard',
//       html: emailHtml,
//       text: `Dear ${user.name}, to reset your password in WorkGuard, please visit the following link: ${resetUrl}. This link is valid for one hour only.`,
//     });

//     await Log.create({
//       userId: user._id,
//       action: 'forgotPassword',
//       status: 'success',
//       ip: req.ip,
//     });

//     console.log(`Password reset email sent to ${user.email} with URL: ${resetUrl}`);

//     res.json({
//       message: 'Password reset email sent',
//       // debugInfo: {
//       //   resetUrl,
//       //   token: resetToken,
//       //   baseUrl,
//       // },
//     });
//   } catch (err) {
//     console.error('Forgot password error:', err);
//     await Log.create({
//       userId: null,
//       action: 'forgotPassword',
//       status: 'error',
//       reason: err.message,
//       ip: req.ip,
//     });
//     res.status(500).json({ message: 'Failed to send reset email'});
//   }
// };

// exports.verifyResetToken = async (req, res) => {
//   try {
//     const { token } = req.params;
//     const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
//     console.log('Verifying token:', { plainToken: token, hashedToken });

//     const user = await User.findOne({
//       resetPasswordToken: hashedToken,
//       resetPasswordExpires: { $gt: Date.now() },
//     });

//     if (!user) {
//       console.log('No user found for hashed token:', hashedToken);
//       return res.status(400).json({ message: 'Invalid or expired reset token' });
//     }

//     console.log('Token verified successfully for user:', user.email);
//     res.json({
//       message: 'Token is valid',
//       user: {
//         name: user.name,
//         email: user.email,
//       },
//     });
//   } catch (err) {
//     console.error('Verify reset token error:', err);
//     res.status(500).json({ message: 'Failed to verify token', error: err.message });
//   }
// };

// exports.resetPassword = async (req, res) => {
//   try {
//     const { token, password } = req.body;
//     if (!token || !password) {
//       return res.status(400).json({ message: 'Token and password are required' });
//     }

//     if (password.length < 8) {
//   return res.status(400).json({
//     message: 'Password must be at least 8 characters'
//   });
// }

//     const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
//     console.log('Resetting password with token:', { plainToken: token, hashedToken });

//     const user = await User.findOne({
//       resetPasswordToken: hashedToken,
//       resetPasswordExpires: { $gt: Date.now() },
//     });
//     if (!user) {
//       console.log('No user found for hashed token:', hashedToken);
//       await Log.create({
//         userId: null,
//         action: 'resetPassword',
//         status: 'failed',
//         reason: 'Invalid or expired token',
//         ip: req.ip,
//       });
//       return res.status(400).json({ message: 'Invalid or expired reset token' });
//     }


//     user.password = password; // Will be hashed by pre-save hook
//     user.isActive = true;
//     user.passwordSet = true;
//     user.resetPasswordToken = undefined;
//     user.resetPasswordExpires = undefined;
//     await user.save();

//     console.log('Password reset successfully for user:', user.email, {
//       isActive: user.isActive,
//       passwordSet: user.passwordSet,
//       hasPassword: !!user.password,
//     });

//     await Log.create({
//       userId: user._id,
//       action: 'resetPassword',
//       status: 'success',
//       ip: req.ip,
//     });

//     res.json({ message: 'Password reset successfully' });
//   } catch (err) {
//     console.error('Reset password error:', err);
//     await Log.create({
//       userId: null,
//       action: 'resetPassword',
//       status: 'error',
//       reason: err.message,
//       ip: req.ip,
//     });
//     res.status(500).json({ message: 'Failed to reset password'});
//   }
// };

//----------------------------------------------------------------

/* ============================================================
   controllers/authController.js
   ✅ Multi-tenant — tenantId في كل query
   ✅ كل شركة بتبعت بإيميلها — sendAlert بـ tenantId آخر parameter
   ✅ مشكلة getProfile اتحلت — السبب كان في ترتيب الـ routes
   ✅ المنطق الأصلي محفوظ 100%
   ============================================================ */

const jwt    = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
// const { normalizeDay, resolveTimezone } = require('../helpers/normalizeDay');
const User = require('../models/User');
const Log  = require('../models/Log');
const { sendAlert } = require('../config/nodemailer');
const Tenant = require('../models/Tenant');
const {buildFrontendUrl}=require('../helpers/urlBuilder');
// ─────────────────────────────────────────────────────────────
// Helper
// ─────────────────────────────────────────────────────────────
// const baseUrl = () =>
//   process.env.NODE_ENV === 'production'
//     ? process.env.FRONTEND_URL
//     : (process.env.FRONTEND_URL || 'http://localhost:5173');




    //

//     function buildFrontendUrl(tenant, path = '') {
//   const base = process.env.FRONTEND_BASE_DOMAIN || 'localhost:5173';
//   return `http://${tenant.subdomain}.${base}${path}`;
// }


    
// ─────────────────────────────────────────────────────────────
// Email HTML templates
// ─────────────────────────────────────────────────────────────
function activationEmailHtml(name, activationUrl) {
  return `
    <!DOCTYPE html>
    <html dir="ltr" lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Account Activation - WorkGuard</title>
      <style>
        body { font-family: Arial, sans-serif; direction: ltr; background-color: #f4f4f4; margin: 0; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
        .content { line-height: 1.6; color: #333; }
        .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h1>Welcome to WorkGuard</h1></div>
        <div class="content">
          <p>Dear ${name},</p>
          <p>A new account has been created for you in the WorkGuard system. Please click the link below to activate your account and set your password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${activationUrl}" class="button">Activate Account and Set Password</a>
          </div>
          <div class="warning">
            <p><strong>Important Security Notice:</strong></p>
            <ul>
              <li>This link is valid for 7 days only from the time this email was sent</li>
              <li>If you did not request this account, please ignore this email</li>
              <li>Do not share this link with anyone else</li>
            </ul>
          </div>
          <p>If you cannot click the link, you can copy and paste the following link into your browser:</p>
          <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${activationUrl}</p>
        </div>
        <div class="footer">
          <p>If you did not request this account, please ignore this email.</p>
          <p>For help and support, please contact the support team.</p>
          <p>Thank you,<br>WorkGuard Team</p>
        </div>
      </div>
    </body>
    </html>
  `;
}

function resetPasswordEmailHtml(name, resetUrl) {
  return `
    <!DOCTYPE html>
    <html dir="ltr" lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>Password Reset - WorkGuard</title>
      <style>
        body { font-family: Arial, sans-serif; direction: ltr; background-color: #f4f4f4; margin: 0; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .header { text-align: center; color: #4A90E2; margin-bottom: 30px; }
        .content { line-height: 1.6; color: #333; }
        .button { display: inline-block; background-color: #4A90E2; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; margin: 20px 0; }
        .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #eee; font-size: 12px; color: #666; }
        .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 10px; border-radius: 5px; margin: 20px 0; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header"><h1>Password Reset</h1></div>
        <div class="content">
          <p>Dear ${name},</p>
          <p>A password reset request has been made for your WorkGuard account. Click the link below to set a new password:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" class="button">Reset Password</a>
          </div>
          <div class="warning">
            <p><strong>Important Security Notice:</strong></p>
            <ul>
              <li>This link is valid for one hour only from the time this email was sent</li>
              <li>If you did not request this, please ignore this email</li>
              <li>Do not share this link with anyone else</li>
            </ul>
          </div>
          <p>If you cannot click the link, you can copy and paste the following link into your browser:</p>
          <p style="word-break: break-all; background-color: #f8f9fa; padding: 10px; border-radius: 5px;">${resetUrl}</p>
        </div>
        <div class="footer">
          <p>If you did not request a password reset, your current password will remain unchanged.</p>
          <p>For help and support, please contact the support team.</p>
          <p>Thank you,<br>WorkGuard Team</p>
        </div>
      </div>
    </body>
    </html>
  `;
}


/* ============================================================
   LOGIN — public
   ============================================================ */
exports.loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;


   if (process.env.NODE_ENV !== 'production') {
  // console.log('Login attempt for email:', email);
}

    // const user = await User.findOne({ email });
    const user = await User.findOne({
  
  //    email,
    email: email.toLowerCase().trim(),

  tenantId: req.tenantId
}).select('+password');
// if (!req.body.tenantId) {
//   return res.status(400).json({
//     message: 'Tenant is required'
//   });
// }

// const user = await User.findOne({
//   email,
//   tenantId: req.body.tenantId
// }).select('+password');

    if (!user) {
      // console.log('User not found for email:', email);
      return res.status(400).json({ success: false, message: 'Email or password is incorrect' });
    }

   

    if (!user.isActive)
      return res.status(403).json({ success: false, message: 'Account is not activated. Please activate your account via the activation link sent to your email.' });

    const lastEmployment = user.employmentHistory?.at(-1);
    if (!lastEmployment || lastEmployment.status !== 'active')
      return res.status(403).json({ success: false, message: 'Your employment is no longer active. Please contact administration.' });

    if (!user.password)
      return res.status(400).json({ success: false, message: 'Password is not set. Please reset your password.' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      // console.log('Password mismatch for user:', email);
      return res.status(400).json({ success: false, message: 'Email or password is incorrect' });
    }
const tenant = await Tenant.findById(user.tenantId)
  .select("timezone")
  .lean();
    // ✅ tenantId في الـ JWT — بيتحط على req.tenantId في كل request
    const token = jwt.sign(
      {
        userId:     user._id,
        tenantId:   user.tenantId,
        role:       user.role,
        workforceParticipation: user.workforceParticipation || 'INCLUDED', 
        adminScope: user.adminScope || { type: 'GLOBAL', branches: [] },
      },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );


    // console.log('Login successful for user:', email);
    res.json({
      success: true,
      message: 'Login successful',
      token,
       tenantTimezone: tenant?.timezone || "UTC",
      user: { id: user._id, name: user.name, email: user.email, role: user.role, adminScope: user.adminScope || null, workforceParticipation: user.workforceParticipation || 'INCLUDED' },
    });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ success: false, message: 'Login error' });
  }
};


/* ============================================================
   REGISTER USER — protected (super admin)
   ============================================================ */
exports.registerUser = async (req, res) => {
  try {
    const {
      name, email, role, branches, phone, address, salary,
      requiredWorkingDays, workingDaysNames, workingHoursPerDay,
      workStartTime, workEndTime, absenceDeductionRate,
    } = req.body;

    if (!name || !email)
      return res.status(400).json({ message: 'Name and email are required' });

    // ✅ تشيك الإيميل داخل الشركة بس — مش globally
    const existingUser = await User.findOne({ email: email.toLowerCase().trim(),
      tenantId: req.tenantId }).lean();
    if (existingUser)
      return res.status(400).json({ message: 'User already exists' });

    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS)
      return res.status(500).json({ message: 'Email service configuration is missing' });

    const activationToken = jwt.sign({ email }, process.env.JWT_SECRET, { expiresIn: '7d' });


    // const activationUrl   = `${baseUrl()}/activate/${activationToken}`;

    const tenant = await Tenant.findById(req.tenantId);

const activationUrl = buildFrontendUrl(
  tenant,
  `/activate/${activationToken}`
);

    // ✅ tenantId في الـ create
    const user = await User.create({
      tenantId: req.tenantId,
      name, email,
      role:                role     || 'staff',
      branches:            Array.isArray(branches) ? branches : [],
      phone, address,
      salary:              salary             ? Number(salary)             : undefined,
      requiredWorkingDays: requiredWorkingDays ? Number(requiredWorkingDays): undefined,
      workingDaysNames:    Array.isArray(workingDaysNames) ? workingDaysNames : undefined,
      workingHoursPerDay:  workingHoursPerDay  ? Number(workingHoursPerDay) : undefined,
      workStartTime, workEndTime,
      absenceDeductionRate: absenceDeductionRate ? Number(absenceDeductionRate) : undefined,
      activationToken,
      activationTokenExpires: Date.now() + 7 * 24 * 60 * 60 * 1000,
      isActive: false,
    });

    // console.log('Complete Activation URL:', activationUrl);

    try {
      // ✅ بنبعت بإيميل الشركة — tenantId آخر parameter
      await sendAlert(email, 'Activate Your Account in WorkGuard', activationEmailHtml(name, activationUrl), true, req.tenantId);

      // console.log(`Activation email sent to ${email}`);
      res.status(201).json({
        message: 'User registered successfully. Activation email sent.',
        user:    { _id: user._id, name: user.name, email: user.email, role: user.role, branches: user.branches },
      });

    } catch (emailError) {
      console.error('Email sending error:', emailError);
      await User.deleteOne({ _id: user._id });
      return res.status(500).json({ message: 'Failed to send activation email', error: emailError.message });
    }

  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Failed to register' });
  }
};


/* ============================================================
   RESEND ACTIVATION
   ============================================================ */
exports.resendActivation = async (req, res) => {
  try {
    const { userId } = req.params;

    // ✅ tenantId في الـ findOne
    const user = await User.findOne({ _id: userId, tenantId: req.tenantId });
    if (!user)
      return res.status(404).json({ message: 'User not found' });
    if (user.isActive && user.passwordSet)
      return res.status(400).json({ message: 'Account already activated' });

    const activationToken       = jwt.sign({ email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
    user.activationToken        = activationToken;
    user.activationTokenExpires = Date.now() + 7 * 24 * 60 * 60 * 1000;
    await user.save();

    // const activationUrl = `${baseUrl()}/activate/${activationToken}`;
const tenant = await Tenant.findById(req.tenantId);

const activationUrl = buildFrontendUrl(
  tenant,
  `/activate/${activationToken}`
);


    // console.log('Complete Activation URL:', activationUrl);

    // ✅ بنبعت بإيميل الشركة — tenantId آخر parameter
    await sendAlert(user.email, 'Reactivate Your Account in WorkGuard', activationEmailHtml(user.name, activationUrl), true, req.tenantId);

    // console.log(`Resend activation email sent to ${user.email}`);
    res.json({ message: 'New activation email sent successfully' });

  } catch (err) {
    console.error('Resend activation error:', err);
    res.status(500).json({ message: 'Failed to resend activation email' });
  }
};


/* ============================================================
   FORGOT PASSWORD — public
   ============================================================ */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ message: 'Email is required' });

    // const user = await User.findOne({ email });

const user = await User.findOne({
  // email,
  email: email.toLowerCase().trim(),
  tenantId: req.tenantId
});

    
    if (!user) {
      await Log.create({ userId: null, tenantId: req.tenantId,action: 'forgotPassword', status: 'failed', reason: 'User not found', ip: req.ip });
      return res.json({ message: 'If this email exists, a reset link has been sent' });
    }

    const resetToken  = crypto.randomBytes(20).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(resetToken).digest('hex');
    user.resetPasswordToken   = hashedToken;
    user.resetPasswordExpires = Date.now() + 60 * 60 * 1000;
    await user.save();

    // const resetUrl = `${baseUrl()}/reset-password/${resetToken}`;

const tenant = await Tenant.findById(user.tenantId);

const resetUrl = buildFrontendUrl(
  tenant,
  `/reset-password/${resetToken}`
);

    // console.log('Complete Reset URL:', resetUrl);

    // ✅ بنبعت بإيميل الشركة — user.tenantId موجود على الـ user object
    await sendAlert(user.email, 'Password Reset - WorkGuard', resetPasswordEmailHtml(user.name, resetUrl), true, user.tenantId);

    await Log.create({ userId: user._id,
      tenantId: req.tenantId, action: 'forgotPassword', status: 'success', ip: req.ip });
    // console.log(`Password reset email sent to ${user.email}`);
    res.json({ message: 'Password reset email sent' });

  } catch (err) {
    console.error('Forgot password error:', err);
    await Log.create({ userId: null,tenantId: req.tenantId, action: 'forgotPassword', status: 'error', reason: err.message, ip: req.ip });
    res.status(500).json({ message: 'Failed to send reset email' });
  }
};


/* ============================================================
   VERIFY RESET TOKEN — public
   ============================================================ */
exports.verifyResetToken = async (req, res) => {
  try {
    const { token }   = req.params;
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    // console.log('Verifying token:', { plainToken: token, hashedToken });

   const user = await User.findOne({
  resetPasswordToken: hashedToken,
  resetPasswordExpires: { $gt: Date.now() },
  tenantId: req.tenantId
});

    if (!user) {
      // console.log('No user found for hashed token:', hashedToken);
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    // console.log('Token verified successfully for user:', user.email);
    res.json({ message: 'Token is valid', user: { name: user.name, email: user.email } });

  } catch (err) {
    console.error('Verify reset token error:', err);
    res.status(500).json({ message: 'Failed to verify token', error: err.message });
  }
};


/* ============================================================
   RESET PASSWORD — public
   ============================================================ */
exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password)
      return res.status(400).json({ message: 'Token and password are required' });

       if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password))

     return res.status(400).json({
  message: 'Password must contain uppercase, lowercase, and number'
});

    if (password.length < 8)
      return res.status(400).json({ message: 'Password must be at least 8 characters' });

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    // console.log('Resetting password with token:', { plainToken: token, hashedToken });

    const user = await User.findOne({
  resetPasswordToken: hashedToken,
  resetPasswordExpires: { $gt: Date.now() },
  tenantId: req.tenantId
});

    if (!user) {
      // console.log('No user found for hashed token:', hashedToken);

      await Log.create({ userId: null, 
        tenantId: req.tenantId,
        action: 'resetPassword', status: 'failed', reason: 'Invalid or expired token', ip: req.ip });

      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    user.password             = password;  // pre-save hook بيعمل hash
    user.isActive             = true;
    user.passwordSet          = true;
    user.resetPasswordToken   = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    // console.log('Password reset successfully for user:', user.email, {
    //   isActive: user.isActive, passwordSet: user.passwordSet, hasPassword: !!user.password,
    // });

    await Log.create({ userId: user._id,tenantId: req.tenantId, action: 'resetPassword', status: 'success', ip: req.ip });
    res.json({ message: 'Password reset successfully' });

  } catch (err) {
    console.error('Reset password error:', err);
    await Log.create({ userId: null, tenantId: req.tenantId,action: 'resetPassword', status: 'error', reason: err.message, ip: req.ip });
    res.status(500).json({ message: 'Failed to reset password' });
  }
};

/* ============================================================
   ACTIVATE ACCOUNT  ← public (token-based)
   ============================================================ */
exports.activateAccount = async (req, res) => {
  try {
    const { token, password } = req.body;

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user= await User.findOne({ email: decoded.email,
      
      activationToken: token ,
    tenantId: req.tenantId

    });

    if (!user)
      return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });

    if (user.isActive) return res.status(400).json({ success: false, message: 'Account already activated' });

       if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password))

     return res.status(400).json({
  message: 'Password must contain uppercase, lowercase, and number'
});

if (password.length < 8) {
  return res.status(400).json({ message: 'Password must be at least 8 characters' });
}

    user.password        = password;
    user.activationToken = null;
    user.isActive        = true;
    await user.save();

    // ✅ tenantId موجود على الـ user object
    Log.create({
      tenantId: user.tenantId,
      userId:   user._id,
      action:   'activateAccount',
      status:   'success',
      reason:   'Account activated by employee',
      metadata: { email: user.email },
    }).catch(() => {});

    res.json({ success: true, message: 'Account activated successfully, you can now log in.' });

  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    console.error('activateAccount error:', err);
    res.status(500).json({ success: false, message: 'Failed to activate account' });
  }
};


/* ============================================================
   VALIDATE TOKEN  ← public
   ============================================================ */
exports.validateToken = async (req, res) => {
  try {
    const { token } = req.body;
    const decoded   = jwt.verify(token, process.env.JWT_SECRET);
    const user      = await User.findOne({ email: decoded.email,
      
      activationToken: token ,
        tenantId: req.tenantId

    }).lean();

    if (!user) return res.status(400).json({ success: false, message: 'Invalid or expired activation link' });
    res.json({ success: true, message: 'Token is valid' });

  } catch (err) {
    if (err.name === 'TokenExpiredError')
      return res.status(400).json({ success: false, message: 'Activation link expired' });
    res.status(500).json({ success: false, message: 'Failed to validate token' });
  }
};

