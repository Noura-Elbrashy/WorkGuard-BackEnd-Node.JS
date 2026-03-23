//no need

// const PDFDocument = require('pdfkit');
// const moment = require('moment');
// const User = require('../models/User');
// const Attendance = require('../models/Attendance');
// const fs = require('fs');
// const path = require('path');
// const contentDisposition = require('content-disposition');

// // Path to Arabic font
// const fontPath = path.join(__dirname, '../fonts/Cairo-Regular.ttf');

// exports.generateUserPDF = async (req, res) => {
//   try {
//     const { userId } = req.params;
//     const lang = req.query.lang || 'ar'; // Default to Arabic
//     moment.locale(lang === 'ar' ? 'ar' : 'en'); // Set moment locale for date formatting

//     // Define translations (ideally load from i18n configuration)
//     const translations = {
//       ar: {
//         reportTitle: 'تقرير الحضور والانصراف',
//         employee: 'الموظف',
//         email: 'البريد الإلكتروني',
//         branches: 'الفرع/الأفرع',
//         salary: 'الراتب',
//         attendanceDetails: 'تفاصيل الحضور',
//         noRecords: 'لا توجد سجلات حضور لهذا الموظف',
//         totalRecords: 'إجمالي السجلات',
//         workingDays: 'أيام العمل',
//         absentDays: 'أيام الغياب',
//         totalLateMinutes: 'إجمالي دقائق التأخير',
//         totalEarlyLeaveMinutes: 'إجمالي دقائق الخروج المبكر',
//         totalWorkHours: 'إجمالي ساعات العمل',
//         date: 'التاريخ',
//         branch: 'الفرع',
//         checkIn: 'وقت الدخول',
//         checkOut: 'وقت الخروج',
//         lateMinutes: 'دقائق التأخير',
//         earlyLeaveMinutes: 'دقائق الخروج المبكر',
//         status: 'الحالة',
//         generatedAt: 'تم إنشاء التقرير في',
//         currency: 'ج.م',
//         page: 'الصفحة',
//       },
//       en: {
//         reportTitle: 'Attendance Report',
//         employee: 'Employee',
//         email: 'Email',
//         branches: 'Branch/Branches',
//         salary: 'Salary',
//         attendanceDetails: 'Attendance Details',
//         noRecords: 'No attendance records found for this employee',
//         totalRecords: 'Total Records',
//         workingDays: 'Working Days',
//         absentDays: 'Absent Days',
//         totalLateMinutes: 'Total Late Minutes',
//         totalEarlyLeaveMinutes: 'Total Early Leave Minutes',
//         totalWorkHours: 'Total Work Hours',
//         date: 'Date',
//         branch: 'Branch',
//         checkIn: 'Check-In Time',
//         checkOut: 'Check-Out Time',
//         lateMinutes: 'Late Minutes',
//         earlyLeaveMinutes: 'Early Leave Minutes',
//         status: 'Status',
//         generatedAt: 'Report Generated At',
//         currency: 'EGP',
//         page: 'Page',
//       },
//     };
//     const t = translations[lang] || translations.ar;

//     // Find user and populate branches
//     const user = await User.findById(userId).populate('branches', 'name');
//     if (!user) {
//       return res.status(404).json({ message: t.noRecords });
//     }

//     // Get attendance records
//     const attendance = await Attendance.find({ user: userId })
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 });

//     // Create PDF document
//     const doc = new PDFDocument({
//       size: 'A4',
//       margins: { top: 50, bottom: 50, left: 50, right: 50 },
//       info: {
//         Title: t.reportTitle,
//         Author: 'Your Company Name',
//         Subject: `Attendance Report for ${user.name}`,
//       },
//       bufferPages: true, // Enable bufferPages for footer
//     });

//     // Set response headers
//     res.setHeader('Content-Type', 'application/pdf');
//     // Safely encode filename with content-disposition
//     const safeFileName = `${encodeURIComponent(user.name)}_report_${moment().format('YYYY-MM-DD')}.pdf`;
//     res.setHeader('Content-Disposition', contentDisposition(safeFileName));

//     // Pipe the PDF to the response
//     doc.pipe(res);

//     // Register Arabic font
//     let fontLoaded = false;
//     if (lang === 'ar' && fs.existsSync(fontPath)) {
//       try {
//         doc.registerFont('Cairo', fontPath);
//         doc.font('Cairo');
//         fontLoaded = true;
//       } catch (fontError) {
//         console.error('Error loading Cairo font:', fontError);
//         doc.font('Helvetica'); // Fallback to Helvetica
//       }
//     } else {
//       doc.font('Helvetica');
//       console.warn(`Font file not found at ${fontPath} or language is ${lang}. Using Helvetica.`);
//     }

//     // Header
//     doc
//       .fontSize(20)
//       .fillColor('#2c3e50')
//       .text(t.reportTitle, { align: 'center' });
//     doc.moveDown(0.5);
//     doc
//       .fontSize(12)
//       .fillColor('gray')
//       .text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align: 'center' });
//     doc.moveDown(1);

//     // Employee Information
//     doc
//       .fontSize(14)
//       .fillColor('#2c3e50')
//       .text(`${t.employee}: ${user.name}`, { align: lang === 'ar' ? 'right' : 'left' });
//     doc.text(`${t.email}: ${user.email}`);
//     const branchNames = user.branches && Array.isArray(user.branches)
//       ? user.branches.map((b) => b.name || b).join(', ')
//       : user.branches?.name || t.noRecords;
//     doc.text(`${t.branches}: ${branchNames}`);
//     if (user.salary) {
//       doc.text(`${t.salary}: ${user.salary} ${t.currency}`);
//     }
//     doc.moveDown(1);

//     // Statistics Section
//     doc
//       .fontSize(14)
//       .fillColor('#2c3e50')
//       .text(t.attendanceDetails, { underline: true });
//     doc.moveDown(0.5);

//     if (attendance.length === 0) {
//       doc.fontSize(12).fillColor('gray').text(t.noRecords, { align: 'center' });
//     } else {
//       // Calculate statistics
//       const totalRecords = attendance.length;
//       const workingDays = attendance.filter((record) => record.dayStatus === 'working').length;
//       const absentDays = attendance.filter((record) => record.dayStatus === 'absent').length;
//       const totalLateMinutes = attendance.reduce((sum, record) => sum + (record.lateMinutes || 0), 0);
//       const totalEarlyLeaveMinutes = attendance.reduce(
//         (sum, record) => sum + (record.earlyLeaveMinutes || 0),
//         0
//       );
//       const totalWorkMinutes = attendance.reduce((sum, record) => sum + (record.durationMinutes || 0), 0);

//       // Add statistics
//       doc.fontSize(12).fillColor('#2c3e50');
//       doc.text(`${t.totalRecords}: ${totalRecords}`);
//       doc.text(`${t.workingDays}: ${workingDays}`);
//       doc.text(`${t.absentDays}: ${absentDays}`);
//       doc.text(`${t.totalLateMinutes}: ${totalLateMinutes}`);
//       doc.text(`${t.totalEarlyLeaveMinutes}: ${totalEarlyLeaveMinutes}`);
//       doc.text(`${t.totalWorkHours}: ${Math.round((totalWorkMinutes / 60) * 100) / 100}`);
//       doc.moveDown(1);

//       // Attendance Table Header
//       const tableTop = doc.y;
//       const tableLeft = 50;
//       const columnWidths = lang === 'ar' ? [80, 100, 80, 80, 60, 60, 60] : [80, 100, 80, 80, 60, 60, 60];
//       const headers = [
//         t.date,
//         t.branch,
//         t.checkIn,
//         t.checkOut,
//         t.lateMinutes,
//         t.earlyLeaveMinutes,
//         t.status,
//       ];

//       // Draw table header
//       doc
//         .fontSize(10)
//         .fillColor('white')
//         .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica-Bold');
//       headers.forEach((header, i) => {
//         doc
//           .rect(tableLeft + columnWidths.slice(0, i).reduce((a, b) => a + b, 0), tableTop, columnWidths[i], 20)
//           .fill('#2c3e50');
//         doc.text(
//           header,
//           tableLeft + columnWidths.slice(0, i).reduce((a, b) => a + b, 0) + 5,
//           tableTop + 5,
//           {
//             width: columnWidths[i] - 10,
//             align: lang === 'ar' ? 'right' : 'left',
//           }
//         );
//       });

//       // Draw attendance records
//       let currentY = tableTop + 20;
//       attendance.forEach((item, i) => {
//         if (currentY > doc.page.height - 100) {
//           doc.addPage();
//           currentY = 50;
//           // Redraw table header on new page
//           doc
//             .fontSize(10)
//             .fillColor('white')
//             .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica-Bold');
//           headers.forEach((header, j) => {
//             doc
//               .rect(tableLeft + columnWidths.slice(0, j).reduce((a, b) => a + b, 0), currentY, columnWidths[j], 20)
//               .fill('#2c3e50');
//             doc.text(
//               header,
//               tableLeft + columnWidths.slice(0, j).reduce((a, b) => a + b, 0) + 5,
//               currentY + 5,
//               {
//                 width: columnWidths[j] - 10,
//                 align: lang === 'ar' ? 'right' : 'left',
//               }
//             );
//           });
//           currentY += 20;
//         }

//         const date = item.checkInTime ? moment(item.checkInTime).format('YYYY-MM-DD') : t.noRecords;
//         const checkIn = item.checkInTime ? moment(item.checkInTime).format('HH:mm') : t.noRecords;
//         const checkOut = item.checkOutTime ? moment(item.checkOutTime).format('HH:mm') : t.noRecords;
//         const branch = item.branch?.name || t.noRecords;
//         const status = item.dayStatus || t.noRecords;
//         const lateMinutes = item.lateMinutes || 0;
//         const earlyLeaveMinutes = item.earlyLeaveMinutes || 0;

//         const rowData = [date, branch, checkIn, checkOut, lateMinutes, earlyLeaveMinutes, status];

//         doc
//           .fontSize(10)
//           .fillColor('black')
//           .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica');
//         rowData.forEach((data, j) => {
//           doc
//             .rect(tableLeft + columnWidths.slice(0, j).reduce((a, b) => a + b, 0), currentY, columnWidths[j], 20)
//             .stroke();
//           doc.text(
//             data.toString(),
//             tableLeft + columnWidths.slice(0, j).reduce((a, b) => a + b, 0) + 5,
//             currentY + 5,
//             {
//               width: columnWidths[j] - 10,
//               align: lang === 'ar' ? 'right' : 'left',
//             }
//           );
//         });
//         currentY += 20;
//       });
//     }

//     // Footer with page number
//     const pageCount = doc.bufferedPageRange().count;
//     for (let i = 1; i <= pageCount; i++) {
//       doc.switchToPage(i - 1);
//       doc
//         .fontSize(10)
//         .fillColor('gray')
//         .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica')
//         .text(
//           `${t.page} ${i} / ${pageCount}`,
//           50,
//           doc.page.height - 50,
//           { align: 'center' }
//         );
//     }

//     // Finalize the PDF
//     doc.end();
//   } catch (err) {
//     console.error('خطأ في توليد تقرير PDF:', err);
//     res.status(500).json({ message: t('error', 'فشل توليد التقرير'), error: err.message });
//   }
// };

// controllers/reportPDFController.js

// const PDFDocument = require('pdfkit');
// const moment = require('moment');
// const fs = require('fs');
// const path = require('path');
// const contentDisposition = require('content-disposition');

// const User = require('../models/User');
// const Attendance = require('../models/Attendance');
// const calcPayrollForUser = require('../helpers/calcPayrollForUser'); // تأكدي من المسار الصحيح

// // مسار الخط العربي
// const fontPath = path.join(__dirname, '../fonts/Cairo-Regular.ttf');

// // Helpers
// function startOfDay(d) {
//   const x = new Date(d);
//   x.setHours(0, 0, 0, 0);
//   return x;
// }
// function endOfDay(d) {
//   const x = new Date(d);
//   x.setHours(23, 59, 59, 999);
//   return x;
// }
// function resolvePeriodFromQuery(q, userHireDate) {
//   const periodType = q.periodType || 'monthly'; // monthly | yearly | range | sinceHire
//   const year = q.year ? Number(q.year) : null;
//   const month = q.month ? Number(q.month) : null;
//   const startDate = q.startDate ? new Date(q.startDate) : null;
//   const endDate = q.endDate ? new Date(q.endDate) : null;

//   let start, end, label;

//   if (periodType === 'monthly') {
//     if (!year || !month || month < 1 || month > 12) {
//       throw new Error('year and month are required for monthly period');
//     }
//     start = startOfDay(new Date(year, month - 1, 1));
//     end = endOfDay(new Date(year, month, 0));
//     label = `${year}-${String(month).padStart(2, '0')}`;
//   } else if (periodType === 'yearly') {
//     if (!year) throw new Error('year is required for yearly period');
//     start = startOfDay(new Date(year, 0, 1));
//     end = endOfDay(new Date(year, 11, 31));
//     label = `${year}`;
//   } else if (periodType === 'range') {
//     if (!startDate || !endDate || isNaN(startDate) || isNaN(endDate)) {
//       throw new Error('startDate and endDate are required for range period');
//     }
//     start = startOfDay(startDate);
//     end = endOfDay(endDate);
//     if (end < start) throw new Error('endDate must be after startDate');
//     label = `${moment(start).format('YYYY-MM-DD')} → ${moment(end).format('YYYY-MM-DD')}`;
//   } else if (periodType === 'sinceHire') {
//     const base = userHireDate ? new Date(userHireDate) : new Date();
//     start = startOfDay(base);
//     end = endOfDay(new Date());
//     label = `Since ${moment(start).format('YYYY-MM-DD')}`;
//   } else {
//     throw new Error('Invalid periodType');
//   }

//   return { periodType, year, month, start, end, label };
// }

// // =============== توليد تقرير PDF فردي ليوزر واحد ===============
// exports.generateUserPDF = async (req, res) => {
//   let t;
//   try {
//     const { userId } = req.params;
//     const lang = req.query.lang || 'ar';
//     const mode = (req.query.mode || 'both').toLowerCase(); // attendance | payroll | both
//     const branchId = req.query.branchId || null;
//     const maxRows = Math.min(Number(req.query.maxRows) || 2000, 5000);

//     moment.locale(lang === 'ar' ? 'ar' : 'en');

//     const translations = {
//       ar: {
//         reportTitle: 'تقرير موظف',
//         employee: 'الموظف',
//         email: 'البريد الإلكتروني',
//         branches: 'الفروع',
//         salary: 'الراتب الأساسي الحالي',
//         hireDate: 'تاريخ بداية العمل',
//         period: 'الفترة',
//         attendanceSummary: 'ملخص الحضور',
//         payrollSummary: 'ملخص الرواتب',
//         attendanceDetails: 'تفاصيل الحضور (سجل يومي)',
//         noRecords: 'لا توجد سجلات حضور في هذه الفترة للموظف',
//         totalRecords: 'إجمالي سجلات الحضور',
//         workingDays: 'أيام العمل الفعلية',
//         expectedWorkingDays: 'أيام العمل المتوقعة',
//         absentDays: 'أيام الغياب',
//         unpaidDays: 'أيام غير مدفوعة (غياب + إجازات غير مدفوعة)',
//         totalLateMinutes: 'إجمالي دقائق التأخير',
//         totalEarlyLeaveMinutes: 'إجمالي دقائق الانصراف المبكر',
//         totalTransitMinutes: 'إجمالي دقائق خصم التنقل',
//         totalWorkHours: 'إجمالي ساعات العمل (محسوبة)',
//         totalBaseSalary: 'إجمالي الرواتب الأساسية في الفترة',
//         totalNetSalary: 'إجمالي الرواتب بعد الخصم',
//         totalDeductions: 'إجمالي الخصومات',
//         lateDeduction: 'خصم التأخير',
//         earlyDeduction: 'خصم الانصراف المبكر',
//         absenceDeduction: 'خصم الغياب/غير المدفوع',
//         transitDeduction: 'خصم التنقل',
//         date: 'التاريخ',
//         branch: 'الفرع',
//         checkIn: 'وقت الدخول',
//         checkOut: 'وقت الخروج',
//         lateMinutes: 'دقائق التأخير',
//         earlyLeaveMinutes: 'دقائق الانصراف المبكر',
//         status: 'الحالة',
//         generatedAt: 'تم إنشاء التقرير في',
//         currency: 'ج.م',
//         page: 'الصفحة',
//         truncatedNote: '⚠ تم عرض جزء من السجلات فقط للحفاظ على أداء النظام.',
//         autoInvalidated: 'مُبطل آليًا'
//       },
//       en: {
//         reportTitle: 'Employee Report',
//         employee: 'Employee',
//         email: 'Email',
//         branches: 'Branches',
//         salary: 'Current Base Salary',
//         hireDate: 'Hire Date',
//         period: 'Period',
//         attendanceSummary: 'Attendance Summary',
//         payrollSummary: 'Payroll Summary',
//         attendanceDetails: 'Daily Attendance Details',
//         noRecords: 'No attendance records for this employee in this period',
//         totalRecords: 'Total Attendance Records',
//         workingDays: 'Actual Working Days',
//         expectedWorkingDays: 'Expected Working Days',
//         absentDays: 'Absence Days',
//         unpaidDays: 'Unpaid Days (absence + unpaid leave)',
//         totalLateMinutes: 'Total Late Minutes',
//         totalEarlyLeaveMinutes: 'Total Early Leave Minutes',
//         totalTransitMinutes: 'Total Transit Deduction Minutes',
//         totalWorkHours: 'Total Work Hours (calculated)',
//         totalBaseSalary: 'Total Base Salaries (period)',
//         totalNetSalary: 'Total Net Salaries',
//         totalDeductions: 'Total Deductions',
//         lateDeduction: 'Late Deduction',
//         earlyDeduction: 'Early Leave Deduction',
//         absenceDeduction: 'Absence/Unpaid Deduction',
//         transitDeduction: 'Transit Deduction',
//         date: 'Date',
//         branch: 'Branch',
//         checkIn: 'Check-In',
//         checkOut: 'Check-Out',
//         lateMinutes: 'Late Minutes',
//         earlyLeaveMinutes: 'Early Leave Minutes',
//         status: 'Status',
//         generatedAt: 'Generated At',
//         currency: 'EGP',
//         page: 'Page',
//         truncatedNote: '⚠ Only part of the records are shown to protect system performance.',
//         autoInvalidated: 'Auto-invalidated'
//       }
//     };

//     t = translations[lang] || translations.ar;

//     // 1) user
//     const user = await User.findById(userId).populate('branches', 'name');
//     if (!user) {
//       return res.status(404).json({ message: 'User not found' });
//     }

//     // 2) Resolve period
//     const { periodType, year, month, start, end, label } = resolvePeriodFromQuery(
//       req.query,
//       user.hireDate || user.contractStartDate || user.createdAt
//     );

//     // Payroll غير مسموح لـ range (علشان ما نطلعش أرقام غلط)
//     if (periodType === 'range' && (mode === 'payroll' || mode === 'both')) {
//       return res.status(400).json({
//         message: 'Payroll mode is only supported for monthly / yearly / sinceHire. Use attendance mode for custom ranges.'
//       });
//     }

//     // 3) Attendance query (مع limit للجدول فقط)
//     const attFilter = {
//       user: user._id,
//       checkInTime: { $gte: start, $lte: end }
//     };
//     if (branchId) attFilter.branch = branchId;

//     const attendanceForStats = await Attendance.find(attFilter).lean(); // full for stats (كمية معقولة عادة)
//     let attendance = await Attendance.find(attFilter)
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 })
//       .limit(maxRows + 1);

//     const truncated = attendance.length > maxRows;
//     if (truncated) attendance = attendance.slice(0, maxRows);

//     // 4) Attendance stats
//     const totalRecords = attendanceForStats.length;
//     const workingDays = attendanceForStats.filter(r => r.dayStatus === 'working').length;
//     const absentDays = attendanceForStats.filter(r => r.dayStatus === 'absent').length;
//     const totalLateMinutes = attendanceForStats.reduce((s, r) => s + (r.lateMinutes || 0), 0);
//     const totalEarlyLeaveMinutes = attendanceForStats.reduce((s, r) => s + (r.earlyLeaveMinutes || 0), 0);
//     const totalTransitMinutes = attendanceForStats.reduce((s, r) => s + (r.transitDeductionMinutes || 0), 0);
//     const totalWorkMinutes = attendanceForStats.reduce((s, r) => s + (r.durationMinutes || 0), 0);

//     // 5) Payroll (لو mode يطلب كده و الفترة مش range)
//     let payrollSummary = null;
//     if (mode === 'payroll' || mode === 'both') {
//       if (periodType === 'monthly') {
//         payrollSummary = await calcPayrollForUser(user._id, year, month);
//       } else if (periodType === 'yearly') {
//         for (let m = 1; m <= 12; m++) {
//           const p = await calcPayrollForUser(user._id, year, m);
//           if (!payrollSummary) {
//             payrollSummary = JSON.parse(JSON.stringify(p));
//           } else {
//             payrollSummary.baseSalary += p.baseSalary;
//             payrollSummary.expectedWorkingDays += p.expectedWorkingDays;
//             payrollSummary.actualWorkingDays += p.actualWorkingDays;
//             payrollSummary.payrollUnpaidDays += p.payrollUnpaidDays;
//             payrollSummary.absenceDeduction += p.absenceDeduction;
//             payrollSummary.lateDeduction += p.lateDeduction;
//             payrollSummary.earlyDeduction += p.earlyDeduction;
//             payrollSummary.transitDeduction += p.transitDeduction;
//             payrollSummary.totalDeductions += p.totalDeductions;
//             payrollSummary.netSalary += p.netSalary;
//             payrollSummary.details.totalLateMinutes += p.details.totalLateMinutes;
//             payrollSummary.details.totalEarlyMinutes += p.details.totalEarlyMinutes;
//             payrollSummary.details.totalTransitDeductionMinutes += p.details.totalTransitDeductionMinutes;
//           }
//         }
//       } else if (periodType === 'sinceHire') {
//         let cy = start.getFullYear();
//         let cm = start.getMonth() + 1;
//         const endYear = end.getFullYear();
//         const endMonth = end.getMonth() + 1;
//         while (cy < endYear || (cy === endYear && cm <= endMonth)) {
//           const p = await calcPayrollForUser(user._id, cy, cm);
//           if (!payrollSummary) {
//             payrollSummary = JSON.parse(JSON.stringify(p));
//           } else {
//             payrollSummary.baseSalary += p.baseSalary;
//             payrollSummary.expectedWorkingDays += p.expectedWorkingDays;
//             payrollSummary.actualWorkingDays += p.actualWorkingDays;
//             payrollSummary.payrollUnpaidDays += p.payrollUnpaidDays;
//             payrollSummary.absenceDeduction += p.absenceDeduction;
//             payrollSummary.lateDeduction += p.lateDeduction;
//             payrollSummary.earlyDeduction += p.earlyDeduction;
//             payrollSummary.transitDeduction += p.transitDeduction;
//             payrollSummary.totalDeductions += p.totalDeductions;
//             payrollSummary.netSalary += p.netSalary;
//             payrollSummary.details.totalLateMinutes += p.details.totalLateMinutes;
//             payrollSummary.details.totalEarlyMinutes += p.details.totalEarlyMinutes;
//             payrollSummary.details.totalTransitDeductionMinutes += p.details.totalTransitDeductionMinutes;
//           }
//           cm++;
//           if (cm > 12) { cm = 1; cy++; }
//         }
//       }
//     }

//     // 6) إعداد PDF
//     const doc = new PDFDocument({
//       size: 'A4',
//       margins: { top: 50, bottom: 50, left: 40, right: 40 },
//       bufferPages: true
//     });

//     res.setHeader('Content-Type', 'application/pdf');
//     const safeFileName = `${encodeURIComponent(user.name)}_${periodType}_report_${moment().format('YYYY-MM-DD')}.pdf`;
//     res.setHeader('Content-Disposition', contentDisposition(safeFileName));

//     doc.pipe(res);

//     // خط عربي لو متوفر
//     let fontLoaded = false;
//     if (lang === 'ar' && fs.existsSync(fontPath)) {
//       try {
//         doc.registerFont('Cairo', fontPath);
//         doc.font('Cairo');
//         fontLoaded = true;
//       } catch {
//         doc.font('Helvetica');
//       }
//     } else {
//       doc.font('Helvetica');
//     }

//     // Header
//     doc
//       .fontSize(18)
//       .fillColor('#2c3e50')
//       .text(t.reportTitle, { align: 'center' })
//       .moveDown(0.3)
//       .fontSize(10)
//       .fillColor('gray')
//       .text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align: 'center' })
//       .moveDown(0.3)
//       .fillColor('#000')
//       .text(`${t.period}: ${label}`, { align: 'center' })
//       .moveDown(1);

//     // Employee info
//     const branchesNames = Array.isArray(user.branches) && user.branches.length
//       ? user.branches.map(b => b.name || b).join(', ')
//       : '-';

//     doc
//       .fontSize(12)
//       .fillColor('#2c3e50')
//       .text(`${t.employee}: ${user.name}`)
//       .fontSize(10)
//       .fillColor('#000')
//       .text(`${t.email}: ${user.email || '-'}`)
//       .text(`${t.branches}: ${branchesNames}`)
//       .text(`${t.hireDate}: ${moment(user.hireDate || user.createdAt).format('YYYY-MM-DD')}`)
//       .text(`${t.salary}: ${user.salary || 0} ${t.currency}`)
//       .moveDown(0.7);

//     // Attendance summary
//     if (mode === 'attendance' || mode === 'both') {
//       doc
//         .fontSize(13)
//         .fillColor('#2c3e50')
//         .text(t.attendanceSummary, { underline: true })
//         .moveDown(0.4)
//         .fontSize(10)
//         .fillColor('#000');

//       if (!totalRecords) {
//         doc.text(t.noRecords).moveDown(0.5);
//       } else {
//         const totalWorkHours = Math.round((totalWorkMinutes / 60) * 100) / 100;
//         doc.text(`${t.totalRecords}: ${totalRecords}`);
//         doc.text(`${t.workingDays}: ${workingDays}`);
//         doc.text(`${t.absentDays}: ${absentDays}`);
//         doc.text(`${t.totalLateMinutes}: ${totalLateMinutes}`);
//         doc.text(`${t.totalEarlyLeaveMinutes}: ${totalEarlyLeaveMinutes}`);
//         doc.text(`${t.totalTransitMinutes}: ${totalTransitMinutes}`);
//         doc.text(`${t.totalWorkHours}: ${totalWorkHours}`);
//         if (truncated) {
//           doc.moveDown(0.3).fillColor('red').text(t.truncatedNote);
//           doc.fillColor('#000');
//         }
//         doc.moveDown(0.7);
//       }
//     }

//     // Payroll summary
//     if ((mode === 'payroll' || mode === 'both') && payrollSummary) {
//       doc
//         .fontSize(13)
//         .fillColor('#2c3e50')
//         .text(t.payrollSummary, { underline: true })
//         .moveDown(0.4)
//         .fontSize(10)
//         .fillColor('#000');

//       doc.text(`${t.totalBaseSalary}: ${payrollSummary.baseSalary.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.totalDeductions}: ${payrollSummary.totalDeductions.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.totalNetSalary}: ${payrollSummary.netSalary.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.unpaidDays}: ${payrollSummary.payrollUnpaidDays}`);
//       doc.text(`${t.lateDeduction}: ${payrollSummary.lateDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.earlyDeduction}: ${payrollSummary.earlyDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.absenceDeduction}: ${payrollSummary.absenceDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.transitDeduction}: ${payrollSummary.transitDeduction.toFixed(2)} ${t.currency}`);
//       doc.moveDown(0.7);
//     }

//     // Attendance table (لو في Attendance مود)
//     if ((mode === 'attendance' || mode === 'both') && attendance.length) {
//       doc
//         .fontSize(13)
//         .fillColor('#2c3e50')
//         .text(t.attendanceDetails, { underline: true })
//         .moveDown(0.4);

//       const tableLeft = 40;
//       let currentY = doc.y;
//       const colWidths = [80, 80, 60, 60, 50, 50, 60]; // date, branch, in, out, late, early, status
//       const headers = [
//         t.date,
//         t.branch,
//         t.checkIn,
//         t.checkOut,
//         t.lateMinutes,
//         t.earlyLeaveMinutes,
//         t.status
//       ];

//       const drawHeader = () => {
//         doc
//           .fontSize(9)
//           .fillColor('white')
//           .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica-Bold');
//         let x = tableLeft;
//         const h = 18;
//         headers.forEach((hText, i) => {
//           doc.rect(x, currentY, colWidths[i], h).fill('#2c3e50');
//           doc.text(hText, x + 3, currentY + 4, {
//             width: colWidths[i] - 6,
//             align: 'center'
//           });
//           x += colWidths[i];
//         });
//         currentY += h;
//       };

//       drawHeader();

//       attendance.forEach((item) => {
//         if (currentY > doc.page.height - 60) {
//           doc.addPage();
//           currentY = 50;
//           drawHeader();
//         }

//         const dateStr = item.checkInTime
//           ? moment(item.checkInTime).format('YYYY-MM-DD')
//           : '-';
//         const inStr = item.checkInTime
//           ? moment(item.checkInTime).format('HH:mm')
//           : '-';
//         const outStr = item.checkOutTime
//           ? moment(item.checkOutTime).format('HH:mm')
//           : '-';
//         const branchName = item.branch?.name || '-';
//         let status = item.dayStatus || '-';
//         if (item.invalidated) status += ` (${t.autoInvalidated})`;
//         const late = item.lateMinutes || 0;
//         const early = item.earlyLeaveMinutes || 0;

//         const row = [dateStr, branchName, inStr, outStr, late, early, status];

//         doc
//           .fontSize(9)
//           .fillColor('black')
//           .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica');

//         let x = tableLeft;
//         const h = 18;
//         row.forEach((val, i) => {
//           doc.rect(x, currentY, colWidths[i], h).stroke();
//           doc.text(String(val), x + 3, currentY + 4, {
//             width: colWidths[i] - 6,
//             align: 'center'
//           });
//           x += colWidths[i];
//         });
//         currentY += h;
//       });
//     }

//     // Footer (page numbers)
//     const pageCount = doc.bufferedPageRange().count;
//     for (let i = 0; i < pageCount; i++) {
//       doc.switchToPage(i);
//       doc
//         .fontSize(9)
//         .fillColor('gray')
//         .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica')
//         .text(`${t.page} ${i + 1} / ${pageCount}`, 50, doc.page.height - 40, {
//           align: 'center'
//         });
//     }

//     doc.end();
//   } catch (err) {
//     console.error('Error generating user PDF:', err);
//     const msg = (t && t.error) || 'فشل توليد التقرير';
//     res.status(500).json({ message: msg, error: err.message });
//   }
// };

// // =============== تقرير جماعي: رواتب + حضور (ملخص) + Top 10 ===============
// exports.generateCompanyPayrollPDF = async (req, res) => {
//   let t;
//   try {
//     const lang = req.query.lang || 'ar';
//     const mode = (req.query.mode || 'both').toLowerCase(); // attendance | payroll | both
//     const periodType = req.query.periodType || 'monthly';   // monthly | yearly
//     const year = req.query.year ? Number(req.query.year) : null;
//     const month = req.query.month ? Number(req.query.month) : null;
//     const branchId = req.query.branchId || null;
//     const maxUsers = Math.min(Number(req.query.maxUsers) || 300, 1000);

//     moment.locale(lang === 'ar' ? 'ar' : 'en');

//     const translations = {
//       ar: {
//         reportTitleMonthly: 'تقرير رواتب وحضور شهري',
//         reportTitleYearly: 'تقرير رواتب وحضور سنوي',
//         period: 'الفترة',
//         branchScopeAll: 'كل الفروع',
//         branchScopeOne: 'فرع محدد',
//         employee: 'الموظف',
//         email: 'البريد الإلكتروني',
//         branches: 'الفروع',
//         baseSalary: 'الراتب الأساسي',
//         expectedWorkingDays: 'أيام العمل المتوقعة',
//         actualWorkingDays: 'أيام العمل الفعلية',
//         unpaidDays: 'أيام غير مدفوعة',
//         lateMinutes: 'دقائق التأخير',
//         earlyMinutes: 'دقائق الانصراف المبكر',
//         transitMinutes: 'دقائق التنقل (خصم)',
//         absenceDeduction: 'خصم الغياب/غير المدفوع',
//         lateDeduction: 'خصم التأخير',
//         earlyDeduction: 'خصم الانصراف المبكر',
//         transitDeduction: 'خصم التنقل',
//         totalDeductions: 'إجمالي الخصومات',
//         netSalary: 'صافي الراتب',
//         totalSalaries: 'إجمالي صافي الرواتب',
//         totalDeductionsAll: 'إجمالي الخصومات الكلية',
//         totalEmployees: 'عدد الموظفين',
//         generatedAt: 'تم إنشاء التقرير في',
//         currency: 'ج.م',
//         page: 'الصفحة',
//         topLate: 'Top 10 أكثر ناس تأخيرًا في الفترة',
//         topCommitted: 'Top 10 أكثر ناس التزامًا (أقل تأخير وأيام غير مدفوعة)',
//         truncatedUsersNote: '⚠ تم تقليص عدد الموظفين في التقرير للحفاظ على الأداء.'
//       },
//       en: {
//         reportTitleMonthly: 'Monthly Attendance & Payroll Report',
//         reportTitleYearly: 'Yearly Attendance & Payroll Report',
//         period: 'Period',
//         branchScopeAll: 'All Branches',
//         branchScopeOne: 'Specific Branch',
//         employee: 'Employee',
//         email: 'Email',
//         branches: 'Branches',
//         baseSalary: 'Base Salary',
//         expectedWorkingDays: 'Expected Working Days',
//         actualWorkingDays: 'Actual Working Days',
//         unpaidDays: 'Unpaid Days',
//         lateMinutes: 'Late Minutes',
//         earlyMinutes: 'Early Leave Minutes',
//         transitMinutes: 'Transit Deduction Minutes',
//         absenceDeduction: 'Absence/Unpaid Deduction',
//         lateDeduction: 'Late Deduction',
//         earlyDeduction: 'Early Leave Deduction',
//         transitDeduction: 'Transit Deduction',
//         totalDeductions: 'Total Deductions',
//         netSalary: 'Net Salary',
//         totalSalaries: 'Total Net Salaries',
//         totalDeductionsAll: 'Total Deductions (All)',
//         totalEmployees: 'Total Employees',
//         generatedAt: 'Generated At',
//         currency: 'EGP',
//         page: 'Page',
//         topLate: 'Top 10 Most Late Employees in Period',
//         topCommitted: 'Top 10 Most Committed Employees (least lates & unpaid days)',
//         truncatedUsersNote: '⚠ Employee list was truncated for performance reasons.'
//       }
//     };

//     t = translations[lang] || translations.ar;

//     if (!year) {
//       return res.status(400).json({ message: 'year is required' });
//     }
//     if (periodType === 'monthly' && (!month || month < 1 || month > 12)) {
//       return res.status(400).json({ message: 'month (1-12) is required for monthly period' });
//     }

//     const label =
//       periodType === 'monthly'
//         ? `${year}-${String(month).padStart(2, '0')}`
//         : `${year}`;

//     // 1) users scope
//     let usersQuery = {};
//     if (branchId) usersQuery.branches = branchId;
//     let users = await User.find(usersQuery).populate('branches', 'name');
//     const truncatedUsers = users.length > maxUsers;
//     if (truncatedUsers) users = users.slice(0, maxUsers);

//     if (!users.length) {
//       return res.status(404).json({ message: 'No users found for this scope' });
//     }

//     // 2) payroll per user
//     const rows = [];
//     const totals = {
//       totalNetSalary: 0,
//       totalDeductions: 0,
//       totalAbsenceDeduction: 0,
//       totalLateDeduction: 0,
//       totalEarlyDeduction: 0,
//       totalTransitDeduction: 0,
//       totalLateMinutes: 0,
//       totalEarlyMinutes: 0,
//       totalTransitMinutes: 0,
//       totalUnpaidDays: 0,
//       totalExpectedWorkingDays: 0,
//       totalActualWorkingDays: 0
//     };

//     for (const user of users) {
//       let payroll = null;

//       if (mode === 'payroll' || mode === 'both' || mode === 'attendance') {
//         // still نستخدم calcPayroll علشان نطلع lateMinutes/absent من مكان واحد
//         if (periodType === 'monthly') {
//           payroll = await calcPayrollForUser(user._id, year, month);
//         } else if (periodType === 'yearly') {
//           for (let m = 1; m <= 12; m++) {
//             const p = await calcPayrollForUser(user._id, year, m);
//             if (!payroll) {
//               payroll = JSON.parse(JSON.stringify(p));
//             } else {
//               payroll.baseSalary += p.baseSalary;
//               payroll.expectedWorkingDays += p.expectedWorkingDays;
//               payroll.actualWorkingDays += p.actualWorkingDays;
//               payroll.payrollUnpaidDays += p.payrollUnpaidDays;
//               payroll.absenceDeduction += p.absenceDeduction;
//               payroll.lateDeduction += p.lateDeduction;
//               payroll.earlyDeduction += p.earlyDeduction;
//               payroll.transitDeduction += p.transitDeduction;
//               payroll.totalDeductions += p.totalDeductions;
//               payroll.netSalary += p.netSalary;
//               payroll.details.totalLateMinutes += p.details.totalLateMinutes;
//               payroll.details.totalEarlyMinutes += p.details.totalEarlyMinutes;
//               payroll.details.totalTransitDeductionMinutes += p.details.totalTransitDeductionMinutes;
//             }
//           }
//         }
//       }

//       if (!payroll) continue;

//       const row = {
//         name: user.name,
//         email: user.email || '-',
//         branches: Array.isArray(user.branches)
//           ? user.branches.map(b => b.name || b).join(', ')
//           : '-',
//         baseSalary: payroll.baseSalary,
//         expectedWorkingDays: payroll.expectedWorkingDays,
//         actualWorkingDays: payroll.actualWorkingDays,
//         unpaidDays: payroll.payrollUnpaidDays,
//         lateMinutes: payroll.details.totalLateMinutes,
//         earlyMinutes: payroll.details.totalEarlyMinutes,
//         transitMinutes: payroll.details.totalTransitDeductionMinutes,
//         absenceDeduction: payroll.absenceDeduction,
//         lateDeduction: payroll.lateDeduction,
//         earlyDeduction: payroll.earlyDeduction,
//         transitDeduction: payroll.transitDeduction,
//         totalDeductions: payroll.totalDeductions,
//         netSalary: payroll.netSalary
//       };

//       rows.push(row);

//       totals.totalNetSalary += row.netSalary;
//       totals.totalDeductions += row.totalDeductions;
//       totals.totalAbsenceDeduction += row.absenceDeduction;
//       totals.totalLateDeduction += row.lateDeduction;
//       totals.totalEarlyDeduction += row.earlyDeduction;
//       totals.totalTransitDeduction += row.transitDeduction;

//       totals.totalLateMinutes += row.lateMinutes;
//       totals.totalEarlyMinutes += row.earlyMinutes;
//       totals.totalTransitMinutes += row.transitMinutes;

//       totals.totalUnpaidDays += row.unpaidDays;
//       totals.totalExpectedWorkingDays += row.expectedWorkingDays;
//       totals.totalActualWorkingDays += row.actualWorkingDays;
//     }

//     // 3) Top 10 lists
//     const topLate = [...rows]
//       .sort((a, b) => b.lateMinutes - a.lateMinutes)
//       .slice(0, 10);

//     const topCommitted = [...rows]
//       .filter(r => r.expectedWorkingDays > 0)
//       .sort((a, b) => {
//         // أقل unpaidDays ثم أقل lateMinutes
//         if (a.unpaidDays !== b.unpaidDays) return a.unpaidDays - b.unpaidDays;
//         if (a.lateMinutes !== b.lateMinutes) return a.lateMinutes - b.lateMinutes;
//         return a.name.localeCompare(b.name);
//       })
//       .slice(0, 10);

//     // 4) PDF
//     const doc = new PDFDocument({
//       size: 'A4',
//       margins: { top: 40, bottom: 40, left: 30, right: 30 },
//       bufferPages: true
//     });

//     res.setHeader('Content-Type', 'application/pdf');
//     const safeFileName = `company_${periodType}_${label}.pdf`;
//     res.setHeader('Content-Disposition', contentDisposition(safeFileName));

//     doc.pipe(res);

//     let fontLoaded = false;
//     if (lang === 'ar' && fs.existsSync(fontPath)) {
//       try {
//         doc.registerFont('Cairo', fontPath);
//         doc.font('Cairo');
//         fontLoaded = true;
//       } catch {
//         doc.font('Helvetica');
//       }
//     } else {
//       doc.font('Helvetica');
//     }

//     const title =
//       periodType === 'monthly'
//         ? t.reportTitleMonthly
//         : t.reportTitleYearly;

//     doc
//       .fontSize(18)
//       .fillColor('#2c3e50')
//       .text(title, { align: 'center' })
//       .moveDown(0.3)
//       .fontSize(10)
//       .fillColor('gray')
//       .text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, {
//         align: 'center'
//       })
//       .moveDown(0.3)
//       .fillColor('#000')
//       .text(`${t.period}: ${label}`, { align: 'center' })
//       .moveDown(0.3)
//       .text(branchId ? t.branchScopeOne : t.branchScopeAll, {
//         align: 'center'
//       })
//       .moveDown(0.7);

//     if (truncatedUsers) {
//       doc
//         .fontSize(9)
//         .fillColor('red')
//         .text(t.truncatedUsersNote, { align: 'center' })
//         .moveDown(0.5);
//     }

//     // Summary
//     doc
//       .fontSize(12)
//       .fillColor('#2c3e50')
//       .text('Summary', { underline: true })
//       .moveDown(0.3)
//       .fontSize(10)
//       .fillColor('#000');

//     doc.text(`${t.totalEmployees}: ${rows.length}`);
//     if (mode === 'payroll' || mode === 'both') {
//       doc.text(`${t.totalSalaries}: ${totals.totalNetSalary.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.totalDeductionsAll}: ${totals.totalDeductions.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.absenceDeduction}: ${totals.totalAbsenceDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.lateDeduction}: ${totals.totalLateDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.earlyDeduction}: ${totals.totalEarlyDeduction.toFixed(2)} ${t.currency}`);
//       doc.text(`${t.transitDeduction}: ${totals.totalTransitDeduction.toFixed(2)} ${t.currency}`);
//     }
//     if (mode === 'attendance' || mode === 'both') {
//       doc.text(`${t.expectedWorkingDays}: ${totals.totalExpectedWorkingDays}`);
//       doc.text(`${t.actualWorkingDays}: ${totals.totalActualWorkingDays}`);
//       doc.text(`${t.unpaidDays}: ${totals.totalUnpaidDays}`);
//       doc.text(`${t.lateMinutes}: ${totals.totalLateMinutes}`);
//       doc.text(`${t.earlyMinutes}: ${totals.totalEarlyMinutes}`);
//       doc.text(`${t.transitMinutes}: ${totals.totalTransitMinutes}`);
//     }

//     doc.moveDown(0.8);

//     // جدول الموظفين
//     const columns = [
//       { key: 'name', label: t.employee, width: 80 },
//       { key: 'branches', label: t.branches, width: 80 },
//       { key: 'baseSalary', label: t.baseSalary, width: 55, show: (mode === 'payroll' || mode === 'both') },
//       { key: 'expectedWorkingDays', label: t.expectedWorkingDays, width: 45, show: true },
//       { key: 'actualWorkingDays', label: t.actualWorkingDays, width: 45, show: true },
//       { key: 'unpaidDays', label: t.unpaidDays, width: 40, show: true },
//       { key: 'lateMinutes', label: t.lateMinutes, width: 45, show: true },
//       { key: 'earlyMinutes', label: t.earlyMinutes, width: 45, show: true },
//       { key: 'transitMinutes', label: t.transitMinutes, width: 45, show: true },
//       { key: 'totalDeductions', label: t.totalDeductions, width: 60, show: (mode === 'payroll' || mode === 'both') },
//       { key: 'netSalary', label: t.netSalary, width: 60, show: (mode === 'payroll' || mode === 'both') }
//     ].filter(c => c.show !== false);

//     const tableLeft = 30;
//     let currentY = doc.y;

//     const drawHeader = () => {
//       doc
//         .fontSize(9)
//         .fillColor('white')
//         .font(fontLoaded ? 'Cairo' : 'Helvetica-Bold');

//       let x = tableLeft;
//       const h = 18;
//       columns.forEach(col => {
//         doc.rect(x, currentY, col.width, h).fill('#2c3e50');
//         doc.text(col.label, x + 3, currentY + 4, {
//           width: col.width - 6,
//           align: 'center'
//         });
//         x += col.width;
//       });
//       currentY += h;
//     };

//     drawHeader();

//     rows.forEach(row => {
//       if (currentY > doc.page.height - 80) {
//         doc.addPage();
//         currentY = 50;
//         drawHeader();
//       }

//       doc
//         .fontSize(8.5)
//         .fillColor('black')
//         .font(fontLoaded ? 'Cairo' : 'Helvetica');

//       let x = tableLeft;
//       const h = 18;
//       columns.forEach(col => {
//         let val = row[col.key];
//         if (typeof val === 'number') val = val.toFixed(2);
//         doc.rect(x, currentY, col.width, h).stroke();
//         doc.text(String(val), x + 3, currentY + 4, {
//           width: col.width - 6,
//           align: 'center'
//         });
//         x += col.width;
//       });
//       currentY += h;
//     });

//     // Top 10 Late
//     doc.addPage();
//     doc
//       .fontSize(12)
//       .fillColor('#2c3e50')
//       .text(t.topLate, { underline: true })
//       .moveDown(0.5)
//       .fontSize(10)
//       .fillColor('#000');

//     topLate.forEach((r, idx) => {
//       doc.text(
//         `${idx + 1}. ${r.name} - ${t.lateMinutes}: ${r.lateMinutes}, ${t.unpaidDays}: ${r.unpaidDays}, ${t.netSalary}: ${r.netSalary.toFixed(2)} ${t.currency}`
//       );
//     });

//     doc.moveDown(1);

//     // Top 10 Committed
//     doc
//       .fontSize(12)
//       .fillColor('#2c3e50')
//       .text(t.topCommitted, { underline: true })
//       .moveDown(0.5)
//       .fontSize(10)
//       .fillColor('#000');

//     topCommitted.forEach((r, idx) => {
//       doc.text(
//         `${idx + 1}. ${r.name} - ${t.lateMinutes}: ${r.lateMinutes}, ${t.unpaidDays}: ${r.unpaidDays}, ${t.actualWorkingDays}/${t.expectedWorkingDays}: ${r.actualWorkingDays}/${r.expectedWorkingDays}`
//       );
//     });

//     // Footer pages
//     const pageCount = doc.bufferedPageRange().count;
//     for (let i = 0; i < pageCount; i++) {
//       doc.switchToPage(i);
//       doc
//         .fontSize(9)
//         .fillColor('gray')
//         .font(fontLoaded ? 'Cairo' : 'Helvetica')
//         .text(`${t.page} ${i + 1} / ${pageCount}`, 50, doc.page.height - 30, {
//           align: 'center'
//         });
//     }

//     doc.end();
//   } catch (err) {
//     console.error('Error generating company payroll PDF:', err);
//     const msg = (t && t.error) || 'فشل توليد التقرير';
//     res.status(500).json({ message: msg, error: err.message });
//   }
// };
// controllers/reportPDFController.js

const PDFDocument = require('pdfkit');
const moment = require('moment');
const fs = require('fs');
const path = require('path');
const contentDisposition = require('content-disposition');
const Attendance = require('../models/Attendance');
const buildCompanyMonthReport = require('../helpers/buildCompanyMonthReport');

const buildUserReportData = require('../helpers/buildUserReportData');
const User = require('../models/User');

const fontPath = path.join(__dirname, '../fonts/Cairo-Regular.ttf');

exports.generateUserPDF = async (req, res) => {
  const { userId } = req.params;
  const {
    from,
    to,
    year,
    month,
    lang = 'ar',
    limit = 1000, // حد أقصى لعدد سجلات الحضور في الجدول
  } = req.query;

  // ترجمات بسيطة
  const translations = {
    ar: {
      reportTitle: 'تقرير الموظف - حضور ورواتب',
      employee: 'الموظف',
      email: 'البريد الإلكتروني',
      branches: 'الفروع',
      salary: 'الراتب الأساسي',
      hireDate: 'تاريخ بدء العمل',
      period: 'الفترة',
      attendanceSummary: 'ملخص الحضور',
      payrollSummary: 'ملخص الراتب',
      daysWorking: 'أيام العمل',
      daysLeavePaid: 'إجازات مدفوعة',
      daysLeaveUnpaid: 'إجازات غير مدفوعة',
      daysAbsent: 'أيام الغياب',
      daysOff: 'أيام الإجازة الرسمية',
      daysInvalid: 'أيام غير صالحة',
      totalLateMinutes: 'إجمالي دقائق التأخير',
      totalEarlyLeaveMinutes: 'إجمالي دقائق الانصراف المبكر',
      totalTransitDeductionMinutes: 'إجمالي دقائق خصم التنقل',
      totalWorkHours: 'إجمالي ساعات العمل',
      noRecords: 'لا توجد سجلات حضور في هذه الفترة',
      date: 'التاريخ',
      weekday: 'اليوم',
      branch: 'الفرع',
      checkIn: 'وقت الدخول',
      checkOut: 'وقت الخروج',
      lateMinutes: 'تأخير (دقيقة)',
      earlyLeaveMinutes: 'انصراف مبكر (دقيقة)',
      transitDeductionMinutes: 'خصم تنقل (دقيقة)',
      status: 'حالة اليوم',
      generatedAt: 'تم إنشاء التقرير في',
      currency: 'ج.م',
      page: 'الصفحة',
      payrollBase: 'إجمالي الرواتب الأساسية في الفترة',
      payrollNet: 'إجمالي صافي الرواتب في الفترة',
      payrollTotalDeductions: 'إجمالي الخصومات في الفترة',
      payrollAbsence: 'خصم الغياب',
      payrollLate: 'خصم التأخير',
      payrollEarly: 'خصم الانصراف المبكر',
      payrollTransit: 'خصم التنقل',
    },
    en: {
      reportTitle: 'Employee Report - Attendance & Payroll',
      employee: 'Employee',
      email: 'Email',
      branches: 'Branches',
      salary: 'Base Salary',
      hireDate: 'Hire Date',
      period: 'Period',
      attendanceSummary: 'Attendance Summary',
      payrollSummary: 'Payroll Summary',
      daysWorking: 'Working Days',
      daysLeavePaid: 'Paid Leave Days',
      daysLeaveUnpaid: 'Unpaid Leave Days',
      daysAbsent: 'Absent Days',
      daysOff: 'Off Days',
      daysInvalid: 'Invalid Days',
      totalLateMinutes: 'Total Late Minutes',
      totalEarlyLeaveMinutes: 'Total Early Leave Minutes',
      totalTransitDeductionMinutes: 'Total Transit Deduction Minutes',
      totalWorkHours: 'Total Work Hours',
      noRecords: 'No attendance records for this period',
      date: 'Date',
      weekday: 'Weekday',
      branch: 'Branch',
      checkIn: 'Check-In',
      checkOut: 'Check-Out',
      lateMinutes: 'Late (min)',
      earlyLeaveMinutes: 'Early Leave (min)',
      transitDeductionMinutes: 'Transit Deduction (min)',
      status: 'Day Status',
      generatedAt: 'Generated at',
      currency: 'EGP',
      page: 'Page',
      payrollBase: 'Total Base Salaries in Period',
      payrollNet: 'Total Net Salaries in Period',
      payrollTotalDeductions: 'Total Deductions in Period',
      payrollAbsence: 'Absence Deduction',
      payrollLate: 'Late Deduction',
      payrollEarly: 'Early Leave Deduction',
      payrollTransit: 'Transit Deduction',
    },
  };

  const t = translations[lang] || translations.ar;
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  try {
    // نتأكد إن اليوزر موجود (بس لو حابة ترجعي رسالة ألطف لو مش موجود)
    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      return res.status(404).json({ message: 'User not found' });
    }

    // نجيب الداتا الموحّدة من الهيلبر
    const data = await buildUserReportData({ userId, from, to, year, month });

    const {
      userBasic,
      period: p,
      attendanceStats,
      attendanceRecords,
      days,
      payroll,
    } = data;

    const rowsLimit = Number(limit) || 1000;
    const limitedRecords = attendanceRecords.slice(0, rowsLimit);

    // إعداد الـ PDF
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      bufferPages: true,
      info: {
        Title: t.reportTitle,
        Author: 'HR System',
        Subject: `Report for ${userBasic.name}`,
      },
    });

    // هيدر HTTP
    res.setHeader('Content-Type', 'application/pdf');
    const safeFileName = `${encodeURIComponent(
      userBasic.name || 'user'
    )}_report_${moment().format('YYYY-MM-DD')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(safeFileName));

    doc.pipe(res);

    // الخط العربي
    let fontLoaded = false;
    if (lang === 'ar' && fs.existsSync(fontPath)) {
      try {
        doc.registerFont('Cairo', fontPath);
        doc.font('Cairo');
        fontLoaded = true;
      } catch (e) {
        console.error('Error loading Cairo font:', e);
        doc.font('Helvetica');
      }
    } else {
      doc.font('Helvetica');
    }

    // العنوان
    doc
      .fontSize(20)
      .fillColor('#2c3e50')
      .text(t.reportTitle, { align: 'center' });
    doc.moveDown(0.5);
    doc
      .fontSize(10)
      .fillColor('gray')
      .text(
        `${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`,
        { align: 'center' }
      );
    doc.moveDown(1);

    // بيانات الموظف
    const branchesText =
      (userBasic.branches || [])
        .map((b) => b.name)
        .filter(Boolean)
        .join(', ') || '-';

    doc
      .fontSize(12)
      .fillColor('#2c3e50')
      .text(`${t.employee}: ${userBasic.name}`, {
        align: lang === 'ar' ? 'right' : 'left',
      });
    doc.text(`${t.email}: ${userBasic.email || '-'}`);
    doc.text(`${t.branches}: ${branchesText}`);
    doc.text(
      `${t.salary}: ${userBasic.salary.toFixed(2)} ${t.currency}`
    );
    if (userBasic.hireDate) {
      doc.text(
        `${t.hireDate}: ${moment(userBasic.hireDate).format('YYYY-MM-DD')}`
      );
    }
    doc.text(`${t.period}: ${p.label}`);
    doc.moveDown(1);

    // ملخص الحضور
    doc
      .fontSize(14)
      .fillColor('#2c3e50')
      .text(t.attendanceSummary, { underline: true });
    doc.moveDown(0.5);

    doc.fontSize(11).fillColor('#000000');
    doc.text(`${t.daysWorking}: ${attendanceStats.workingDays}`);
    doc.text(`${t.daysLeavePaid}: ${attendanceStats.paidLeaveDays}`);
    doc.text(`${t.daysLeaveUnpaid}: ${attendanceStats.unpaidLeaveDays}`);
    doc.text(`${t.daysAbsent}: ${attendanceStats.absentDays}`);
    doc.text(`${t.daysOff}: ${attendanceStats.offDays}`);
    doc.text(`${t.daysInvalid}: ${attendanceStats.invalidDays}`);
    doc.text(
      `${t.totalLateMinutes}: ${attendanceStats.totalLateMinutes}`
    );
    doc.text(
      `${t.totalEarlyLeaveMinutes}: ${attendanceStats.totalEarlyLeaveMinutes}`
    );
    doc.text(
      `${t.totalTransitDeductionMinutes}: ${attendanceStats.totalTransitDeductionMinutes}`
    );
    doc.text(
      `${t.totalWorkHours}: ${attendanceStats.totalWorkHours}`
    );

    doc.moveDown(1);

    // ملخص الراتب (لو متوفر)
    if (payroll && payroll.items && payroll.items.length) {
      doc
        .fontSize(14)
        .fillColor('#2c3e50')
        .text(t.payrollSummary, { underline: true });
      doc.moveDown(0.5);

      const pt = payroll.totals;

      doc.fontSize(11).fillColor('#000000');
      doc.text(
        `${t.payrollBase}: ${pt.totalBaseSalary.toFixed(2)} ${t.currency}`
      );
      doc.text(
        `${t.payrollNet}: ${pt.totalNetSalary.toFixed(2)} ${t.currency}`
      );
      doc.text(
        `${t.payrollTotalDeductions}: ${pt.totalDeductions.toFixed(
          2
        )} ${t.currency}`
      );
      doc.text(
        `${t.payrollAbsence}: ${pt.totalAbsenceDeduction.toFixed(
          2
        )} ${t.currency}`
      );
      doc.text(
        `${t.payrollLate}: ${pt.totalLateDeduction.toFixed(
          2
        )} ${t.currency}`
      );
      doc.text(
        `${t.payrollEarly}: ${pt.totalEarlyDeduction.toFixed(
          2
        )} ${t.currency}`
      );
      doc.text(
        `${t.payrollTransit}: ${pt.totalTransitDeduction.toFixed(
          2
        )} ${t.currency}`
      );
      doc.moveDown(1);
    }

    // جدول الحضور
    doc
      .fontSize(13)
      .fillColor('#2c3e50')
      .text(
        `${t.attendanceSummary} (${limitedRecords.length} / ${attendanceRecords.length})`,
        { underline: true }
      );
    doc.moveDown(0.5);

    if (!limitedRecords.length) {
      doc.fontSize(11).fillColor('gray').text(t.noRecords, {
        align: 'center',
      });
    } else {
      const tableTop = doc.y;
      const tableLeft = 40;

      // الأعمدة: تاريخ - يوم - فرع - دخول - خروج - Late - Early - Transit - حالة
      const columnWidths = [70, 60, 80, 60, 60, 50, 60, 60, 70];
      const headers = [
        t.date,
        t.weekday,
        t.branch,
        t.checkIn,
        t.checkOut,
        t.lateMinutes,
        t.earlyLeaveMinutes,
        t.transitDeductionMinutes,
        t.status,
      ];

      // رأس الجدول
      doc
        .fontSize(9)
        .fillColor('white')
        .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica-Bold');

      headers.forEach((header, i) => {
        const x =
          tableLeft +
          columnWidths.slice(0, i).reduce((a, b) => a + b, 0);
        doc.rect(x, tableTop, columnWidths[i], 18).fill('#2c3e50');
        doc.text(header, x + 3, tableTop + 4, {
          width: columnWidths[i] - 6,
          align: lang === 'ar' ? 'right' : 'left',
        });
      });

      let currentY = tableTop + 18;

      const drawRow = (row) => {
        if (currentY > doc.page.height - 80) {
          doc.addPage();
          currentY = 50;

          // إعادة رسم الرأس
          doc
            .fontSize(9)
            .fillColor('white')
            .font(
              fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica-Bold'
            );
          headers.forEach((header, i) => {
            const x =
              tableLeft +
              columnWidths.slice(0, i).reduce((a, b) => a + b, 0);
            doc.rect(x, currentY, columnWidths[i], 18).fill('#2c3e50');
            doc.text(header, x + 3, currentY + 4, {
              width: columnWidths[i] - 6,
              align: lang === 'ar' ? 'right' : 'left',
            });
          });
          currentY += 18;
        }

        doc
          .fontSize(9)
          .fillColor('black')
          .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica');

        row.forEach((cell, i) => {
          const x =
            tableLeft +
            columnWidths.slice(0, i).reduce((a, b) => a + b, 0);
          doc.rect(x, currentY, columnWidths[i], 16).stroke();
          doc.text(cell, x + 3, currentY + 3, {
            width: columnWidths[i] - 6,
            align: lang === 'ar' ? 'right' : 'left',
          });
        });

        currentY += 16;
      };

      limitedRecords.forEach((att) => {
        const d = att.checkInTime
          ? moment(att.checkInTime).format('YYYY-MM-DD')
          : '-';
        const weekday = att.checkInTime
          ? getWeekdayName(new Date(att.checkInTime))
          : '-';
        const branch = att.branch?.name || '-';
        const ci = att.checkInTime
          ? moment(att.checkInTime).format('HH:mm')
          : '-';
        const co = att.checkOutTime
          ? moment(att.checkOutTime).format('HH:mm')
          : '-';
        const late = att.lateMinutes || 0;
        const early = att.earlyLeaveMinutes || 0;
        const transit = att.transitDeductionMinutes || 0;
        const status = att.dayStatus || '-';

        drawRow([
          String(d),
          String(weekday),
          String(branch),
          String(ci),
          String(co),
          String(late),
          String(early),
          String(transit),
          String(status),
        ]);
      });
    }

    // Footer: أرقام الصفحات
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(9)
        .fillColor('gray')
        .font(fontLoaded && lang === 'ar' ? 'Cairo' : 'Helvetica')
        .text(
          `${t.page} ${i + 1} / ${pageCount}`,
          50,
          doc.page.height - 40,
          { align: 'center' }
        );
    }

    doc.end();
  } catch (err) {
    console.error('Error generating user PDF report:', err);
    return res.status(500).json({
      message:
        lang === 'ar'
          ? 'فشل توليد تقرير الموظف'
          : 'Failed to generate user report',
      error: err.message,
    });
  }
};
// ============================
// 2) تقرير PDF جماعي شهري
// ============================
exports.generateCompanyPayrollPDF = async (req, res) => {
  const lang = req.query.lang || 'ar';
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  const translations = {
    ar: {
      reportTitle: 'تقرير الرواتب والحضور الشهري',
      companySummary: 'ملخص الشركة',
      period: 'الفترة',
      branch: 'الفرع',
      allBranches: 'كل الفروع',
      totals: 'الإجماليات',
      baseSalary: 'إجمالي الرواتب الأساسية',
      netSalary: 'إجمالي صافي الرواتب',
      totalDeductions: 'إجمالي الخصومات',
      absenceDeduction: 'خصم الغياب',
      lateDeduction: 'خصم التأخير',
      earlyDeduction: 'خصم الانصراف المبكر',
      transitDeduction: 'خصم التنقل',
      daysSummary: 'ملخص الأيام',
      workingDays: 'أيام عمل',
      paidLeaveDays: 'إجازة مدفوعة',
      unpaidLeaveDays: 'إجازة غير مدفوعة',
      absentDays: 'أيام غياب',
      offDays: 'أيام Off',
      invalidDays: 'أيام غير صالحة',
      employeesTable: 'تفاصيل الموظفين',
      employee: 'الموظف',
      email: 'الإيميل',
      branches: 'الفروع',
      expectedWorkingDays: 'أيام العمل المتوقعة',
      actualWorkingDays: 'أيام العمل الفعلية',
      unpaidDays: 'أيام غير مدفوعة',
      lateMinutes: 'دقائق تأخير',
      earlyMinutes: 'دقائق انصراف مبكر',
      transitMinutes: 'دقائق خصم تنقل',
      netSalaryCol: 'صافي الراتب',
      totalDeductionsCol: 'إجمالي الخصومات',
      topLate: 'أكثر الموظفين تأخيرًا',
      topCommitted: 'أكثر الموظفين التزامًا',
      generatedAt: 'تم إنشاء التقرير في',
      page: 'الصفحة',
    },
    en: {
      reportTitle: 'Monthly Payroll & Attendance Report',
      companySummary: 'Company Summary',
      period: 'Period',
      branch: 'Branch',
      allBranches: 'All branches',
      totals: 'Totals',
      baseSalary: 'Total Base Salary',
      netSalary: 'Total Net Salary',
      totalDeductions: 'Total Deductions',
      absenceDeduction: 'Absence Deduction',
      lateDeduction: 'Late Deduction',
      earlyDeduction: 'Early Leave Deduction',
      transitDeduction: 'Transit Deduction',
      daysSummary: 'Days Summary',
      workingDays: 'Working Days',
      paidLeaveDays: 'Paid Leave Days',
      unpaidLeaveDays: 'Unpaid Leave Days',
      absentDays: 'Absent Days',
      offDays: 'Off Days',
      invalidDays: 'Invalid Days',
      employeesTable: 'Employees Details',
      employee: 'Employee',
      email: 'Email',
      branches: 'Branches',
      expectedWorkingDays: 'Expected Working Days',
      actualWorkingDays: 'Actual Working Days',
      unpaidDays: 'Unpaid Days',
      lateMinutes: 'Late Minutes',
      earlyMinutes: 'Early Minutes',
      transitMinutes: 'Transit Minutes',
      netSalaryCol: 'Net Salary',
      totalDeductionsCol: 'Total Deductions',
      topLate: 'Top Late Employees',
      topCommitted: 'Top Committed Employees',
      generatedAt: 'Generated at',
      page: 'Page',
    },
  };
  const t = translations[lang] || translations.ar;

  try {
    const { year, month, branchId, topLimit } = req.query;
    if (!year || !month) {
      return res.status(400).json({ message: 'year و month مطلوبين للتقرير' });
    }

    const report = await buildCompanyMonthReport({
      year,
      month,
      branchId,
      topLimit: Number(topLimit) || 10,
    });

    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 50, bottom: 50, left: 50, right: 50 },
      bufferPages: true,
    });

    // headers
    res.setHeader('Content-Type', 'application/pdf');
    const safeFileName = `company_payroll_${year}-${String(month).padStart(2, '0')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(safeFileName));

    doc.pipe(res);

    // font
    let fontLoaded = false;
    if (lang === 'ar' && fs.existsSync(fontPath)) {
      try {
        doc.registerFont('Cairo', fontPath);
        doc.font('Cairo');
        fontLoaded = true;
      } catch (e) {
        console.error('Error loading Cairo font:', e);
        doc.font('Helvetica');
      }
    } else {
      doc.font('Helvetica');
    }

    const alignMain = lang === 'ar' ? 'right' : 'left';

    // ===== عنوان التقرير =====
    doc
      .fontSize(20)
      .fillColor('#2c3e50')
      .text(t.reportTitle, { align: 'center' });
    doc
      .fontSize(11)
      .fillColor('gray')
      .text(
        `${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`,
        { align: 'center' }
      );
    doc.moveDown();

    // ===== ملخص الشركة =====
    doc
      .fontSize(14)
      .fillColor('#2c3e50')
      .text(t.companySummary, { underline: true, align: alignMain });
    doc.moveDown(0.3);

    doc
      .fontSize(11)
      .fillColor('black')
      .text(
        `${t.period}: ${year}-${String(month).padStart(2, '0')}`,
        { align: alignMain }
      );
    doc.text(
      `${t.branch}: ${
        report.branchId === 'all' ? t.allBranches : report.branchId
      }`,
      { align: alignMain }
    );
    doc.moveDown(0.5);

    // إجماليات الفلوس
    doc
      .fontSize(12)
      .fillColor('#2c3e50')
      .text(t.totals, { align: alignMain });
    doc
      .fontSize(11)
      .fillColor('black')
      .text(`${t.baseSalary}: ${report.totals.baseSalary.toFixed(2)}`, {
        align: alignMain,
      });
    doc.text(`${t.netSalary}: ${report.totals.netSalary.toFixed(2)}`, {
      align: alignMain,
    });
    doc.text(
      `${t.totalDeductions}: ${report.totals.totalDeductions.toFixed(2)}`,
      { align: alignMain }
    );
    doc.text(
      `${t.absenceDeduction}: ${report.totals.absenceDeduction.toFixed(2)}`,
      { align: alignMain }
    );
    doc.text(
      `${t.lateDeduction}: ${report.totals.lateDeduction.toFixed(2)}`,
      { align: alignMain }
    );
    doc.text(
      `${t.earlyDeduction}: ${report.totals.earlyDeduction.toFixed(2)}`,
      { align: alignMain }
    );
    doc.text(
      `${t.transitDeduction}: ${report.totals.transitDeduction.toFixed(2)}`,
      { align: alignMain }
    );
    doc.moveDown(0.5);

    // ملخص الأيام
    doc
      .fontSize(12)
      .fillColor('#2c3e50')
      .text(t.daysSummary, { align: alignMain });
    doc
      .fontSize(11)
      .fillColor('black')
      .text(`${t.workingDays}: ${report.totals.workingDays}`, {
        align: alignMain,
      });
    doc.text(`${t.paidLeaveDays}: ${report.totals.paidLeaveDays}`, {
      align: alignMain,
    });
    doc.text(`${t.unpaidLeaveDays}: ${report.totals.unpaidLeaveDays}`, {
      align: alignMain,
    });
    doc.text(`${t.absentDays}: ${report.totals.absentDays}`, {
      align: alignMain,
    });
    doc.text(`${t.offDays}: ${report.totals.offDays}`, {
      align: alignMain,
    });
    doc.text(`${t.invalidDays}: ${report.totals.invalidDays}`, {
      align: alignMain,
    });

    doc.addPage();

    // ===== جدول الموظفين =====
    doc
      .fontSize(14)
      .fillColor('#2c3e50')
      .text(t.employeesTable, { underline: true, align: alignMain });
    doc.moveDown(0.5);

    const tableLeft = 40;
    const colWidths = [90, 110, 70, 70, 60, 60, 60, 70]; // تقدر تعدلي لو حابة
    const headers = [
      t.employee,
      t.email,
      t.branches,
      t.netSalaryCol,
      t.unpaidDays,
      t.lateMinutes,
      t.earlyMinutes,
      t.totalDeductionsCol,
    ];

    const drawHeader = (y) => {
      doc.fontSize(9).fillColor('white');
      headers.forEach((h, idx) => {
        const x =
          tableLeft +
          colWidths.slice(0, idx).reduce((a, b) => a + b, 0);
        doc.rect(x, y, colWidths[idx], 18).fill('#2c3e50');
        doc.text(h, x + 3, y + 4, {
          width: colWidths[idx] - 6,
          align: lang === 'ar' ? 'right' : 'left',
        });
      });
    };

    const drawRow = (y, row) => {
      doc.fontSize(9).fillColor('black');
      const data = [
        row.name,
        row.email,
        row.branches,
        row.netSalary,
        row.unpaidDays,
        row.lateMinutes,
        row.earlyMinutes,
        row.totalDeductions,
      ];
      data.forEach((val, idx) => {
        const x =
          tableLeft +
          colWidths.slice(0, idx).reduce((a, b) => a + b, 0);
        doc.rect(x, y, colWidths[idx], 18).stroke();
        doc.text(String(val ?? ''), x + 3, y + 4, {
          width: colWidths[idx] - 6,
          align: lang === 'ar' ? 'right' : 'left',
        });
      });
    };

    let currentY = doc.y + 10;
    drawHeader(currentY);
    currentY += 18;

    const rows = report.employees.map((emp) => {
      const p = emp.payroll;
      return {
        name: emp.name,
        email: emp.email,
        branches: (emp.branches || []).map((b) => b.name).join(', '),
        netSalary: p.netSalary.toFixed(2),
        unpaidDays: p.payrollUnpaidDays,
        lateMinutes: emp.metrics.totalLateMinutes,
        earlyMinutes: emp.metrics.totalEarlyMinutes,
        totalDeductions: p.totalDeductions.toFixed(2),
      };
    });

    for (const row of rows) {
      if (currentY > doc.page.height - 80) {
        doc.addPage();
        currentY = 60;
        drawHeader(currentY);
        currentY += 18;
      }
      drawRow(currentY, row);
      currentY += 18;
    }

    // ===== Top 10 =====
    doc.addPage();
    doc
      .fontSize(14)
      .fillColor('#2c3e50')
      .text(t.topLate, { align: alignMain });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('black');
    report.topLate.forEach((emp, idx) => {
      doc.text(
        `${idx + 1}. ${emp.name} — ${t.lateMinutes}: ${
          emp.metrics.totalLateMinutes
        }`,
        { align: alignMain }
      );
    });

    doc.moveDown(1);
    doc
      .fontSize(14)
      .fillColor('#2c3e50')
      .text(t.topCommitted, { align: alignMain });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('black');
    report.topCommitted.forEach((emp, idx) => {
      doc.text(
        `${idx + 1}. ${emp.name} — ${t.workingDays}: ${
          emp.metrics.workingDays
        }, ${t.unpaidLeaveDays}: ${emp.metrics.unpaidLeaveDays}`,
        { align: alignMain }
      );
    });

    // ===== Footer (pages) =====
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      doc
        .fontSize(9)
        .fillColor('gray')
        .text(
          `${t.page} ${i + 1} / ${pageCount}`,
          50,
          doc.page.height - 40,
          { align: 'center' }
        );
    }

    doc.end();
  } catch (err) {
    console.error('generateCompanyPayrollPDF error:', err);
    res.status(500).json({
      message: 'فشل توليد تقرير الرواتب الجماعي',
      error: err.message,
    });
  }
};

// --------------------
// Additional PDF endpoints (real implementations)
// --------------------

/**
 * generateUserAttendancePDF
 * - يعرض ملخص الحضور والجدول فقط (بدون Payroll التفصيلي)
 */
exports.generateUserAttendancePDF = async (req, res) => {
  const { userId } = req.params;
  const { from, to, year, month, lang = 'ar', limit = 2000 } = req.query;
  const tMap = {
    ar: { title: 'تقرير الحضور', generatedAt: 'تم إنشاء التقرير في', noRecords: 'لا توجد سجلات' },
    en: { title: 'Attendance Report', generatedAt: 'Generated at', noRecords: 'No records' }
  };
  const t = tMap[lang] || tMap.ar;
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  try {
    const data = await buildUserReportData({ userId, from, to, year, month });
    const { userBasic, period, attendanceStats, attendanceRecords } = data;
    const rows = attendanceRecords.slice(0, Number(limit) || 2000);

    // PDF setup
    const doc = new PDFDocument({ size: 'A4', margins:{top:50,bottom:50,left:50,right:50}, bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    const filename = `${encodeURIComponent(userBasic.name || 'user')}_attendance_${moment().format('YYYY-MM-DD')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(filename));
    doc.pipe(res);

    // font
    let fontLoaded = false;
    if (lang === 'ar' && fs.existsSync(fontPath)) {
      try { doc.registerFont('Cairo', fontPath); doc.font('Cairo'); fontLoaded = true; }
      catch (e) { doc.font('Helvetica'); }
    } else doc.font('Helvetica');

    // header
    doc.fontSize(18).text(t.title, { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(9).fillColor('gray').text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align: 'center' });
    doc.moveDown(1);

    // user info + period
    doc.fontSize(11).fillColor('#2c3e50').text(`${userBasic.name} (${userBasic.email || '-'})`);
    doc.fontSize(10).fillColor('black').text(`Period: ${period.label}`);
    doc.moveDown(0.7);

    // stats summary (compact)
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'ملخص الحضور' : 'Attendance Summary', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('black');
    doc.text(`${lang === 'ar' ? 'أيام العمل' : 'Working days'}: ${attendanceStats.workingDays}`);
    doc.text(`${lang === 'ar' ? 'أيام الغياب' : 'Absent days'}: ${attendanceStats.absentDays}`);
    doc.text(`${lang === 'ar' ? 'إجمالي دقائق التأخير' : 'Total late (min)'}: ${attendanceStats.totalLateMinutes}`);
    doc.text(`${lang === 'ar' ? 'إجمالي دقائق الانصراف المبكر' : 'Total early leave (min)'}: ${attendanceStats.totalEarlyLeaveMinutes}`);
    doc.moveDown(0.7);

    // table header
    doc.fontSize(11).fillColor('#2c3e50').text(lang === 'ar' ? 'سجل الحضور' : 'Attendance records', { underline: true });
    doc.moveDown(0.3);

    if (!rows.length) {
      doc.fontSize(11).fillColor('gray').text(t.noRecords, { align: 'center' });
      doc.end();
      return;
    }

    const tableLeft = 40;
    const colWidths = [70, 80, 60, 60, 60]; // date, branch, in, out, status
    const headers = [ lang === 'ar' ? 'التاريخ' : 'Date', lang === 'ar' ? 'الفرع' : 'Branch', lang === 'ar' ? 'دخول' : 'In', lang === 'ar' ? 'خروج' : 'Out', lang === 'ar' ? 'الحالة' : 'Status' ];

    // draw header
    const tableTop = doc.y;
    doc.fontSize(9).fillColor('white').font('Helvetica-Bold');
    headers.forEach((h, i) => {
      const x = tableLeft + colWidths.slice(0,i).reduce((a,b)=>a+b,0);
      doc.rect(x, tableTop, colWidths[i], 18).fill('#2c3e50');
      doc.text(h, x+4, tableTop+4, { width: colWidths[i]-6, align: 'left' });
    });

    let currentY = tableTop + 18;
    doc.font('Helvetica').fillColor('black').fontSize(9);
    for (const att of rows) {
      if (currentY > doc.page.height - 80) { doc.addPage(); currentY = 60; }
      const d = att.checkInTime ? moment(att.checkInTime).format('YYYY-MM-DD') : '-';
      const br = att.branch?.name || '-';
      const ci = att.checkInTime ? moment(att.checkInTime).format('HH:mm') : '-';
      const co = att.checkOutTime ? moment(att.checkOutTime).format('HH:mm') : '-';
      const st = att.dayStatus || '-';
      const cells = [d, br, ci, co, st];
      cells.forEach((c,i) => {
        const x = tableLeft + colWidths.slice(0,i).reduce((a,b)=>a+b,0);
        doc.rect(x, currentY, colWidths[i], 16).stroke();
        doc.text(String(c), x+4, currentY+3, { width: colWidths[i]-6, align: 'left' });
      });
      currentY += 16;
    }

    // pages footer
    const pageCount = doc.bufferedPageRange().count;
    for (let i=0;i<pageCount;i++){
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('gray').text(`${lang === 'ar' ? 'الصفحة' : 'Page'} ${i+1} / ${pageCount}`, 50, doc.page.height-40, { align: 'center' });
    }

    doc.end();
  } catch (err) {
    console.error('generateUserAttendancePDF error:', err);
    res.status(500).json({ message: 'Failed to generate attendance PDF', error: err.message });
  }
};


/**
 * generateUserPayrollPDF
 * - يعرض تفاصيل البيرول (إن وُجد) + ملخص سريع للحضور
 */
exports.generateUserPayrollPDF = async (req, res) => {
  const { userId } = req.params;
  const { year, month, lang = 'ar' } = req.query;
  const t = { ar: { title: 'تقرير الرواتب', generatedAt: 'تم إنشاء التقرير في' }, en: { title:'Payroll Report', generatedAt:'Generated at' } }[lang] || { title: 'تقرير الرواتب', generatedAt: 'تم إنشاء التقرير' };
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  try {
    if (!year || !month) return res.status(400).json({ message: 'year و month مطلوبين' });

    const data = await buildUserReportData({ userId, year, month });
    const { userBasic, payroll, attendanceStats } = data;

    if (!payroll || !payroll.items || !payroll.items.length) {
      return res.status(404).json({ message: 'Payroll data not available for this period' });
    }

    const doc = new PDFDocument({ size: 'A4', margins:{top:50,bottom:50,left:50,right:50}, bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    const filename = `${encodeURIComponent(userBasic.name || 'user')}_payroll_${year}-${String(month).padStart(2,'0')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(filename));
    doc.pipe(res);

    // font
    if (lang === 'ar' && fs.existsSync(fontPath)) { try { doc.registerFont('Cairo', fontPath); doc.font('Cairo'); } catch(e){ doc.font('Helvetica'); } } else doc.font('Helvetica');

    // header
    doc.fontSize(18).fillColor('#2c3e50').text(t.title, { align: 'center' });
    doc.moveDown(0.4);
    doc.fontSize(9).fillColor('gray').text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align: 'center' });
    doc.moveDown(1);

    // user info
    doc.fontSize(12).fillColor('#2c3e50').text(`${userBasic.name} — ${userBasic.email || '-'}`);
    doc.fontSize(10).fillColor('black').text(`Period: ${year}-${String(month).padStart(2,'0')}`);
    doc.moveDown(0.6);

    // payroll totals
    const totals = payroll.totals || {};
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'ملخص الرواتب' : 'Payroll Summary', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('black');
    doc.text(`${lang === 'ar' ? 'الراتب الأساسي' : 'Base salary'}: ${totals.totalBaseSalary?.toFixed?.(2) ?? '-'}`);
    doc.text(`${lang === 'ar' ? 'صافي الراتب' : 'Net salary'}: ${totals.totalNetSalary?.toFixed?.(2) ?? '-'}`);
    doc.text(`${lang === 'ar' ? 'إجمالي الخصومات' : 'Total deductions'}: ${totals.totalDeductions?.toFixed?.(2) ?? '-'}`);
    doc.moveDown(0.6);

    // breakdown (per payroll item)
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'تفاصيل الراتب' : 'Payroll Details', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('black');
    payroll.items.forEach((p) => {
      doc.text(`${p.period.year}-${String(p.period.month).padStart(2,'0')} — ${lang === 'ar' ? 'Base' : 'Base'}: ${p.baseSalary.toFixed(2)} — ${lang === 'ar' ? 'Net' : 'Net'}: ${p.netSalary.toFixed(2)}`);
      doc.moveDown(0.2);
    });

    // small attendance summary
    doc.moveDown(0.6);
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'ملخص الحضور' : 'Attendance Summary', { underline: true });
    doc.moveDown(0.2);
    doc.fontSize(10).fillColor('black');
    doc.text(`${lang === 'ar' ? 'أيام العمل' : 'Working days'}: ${attendanceStats.workingDays}`);
    doc.text(`${lang === 'ar' ? 'إجمالي دقائق التأخير' : 'Total late (min)'}: ${attendanceStats.totalLateMinutes}`);

    // footer pages
    const pageCount = doc.bufferedPageRange().count;
    for (let i=0;i<pageCount;i++){
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('gray').text(`${lang === 'ar' ? 'الصفحة' : 'Page'} ${i+1} / ${pageCount}`, 50, doc.page.height-40, { align: 'center' });
    }

    doc.end();
  } catch (err) {
    console.error('generateUserPayrollPDF error:', err);
    res.status(500).json({ message: 'Failed to generate payroll PDF', error: err.message });
  }
};


/**
 * generateCompanyPDF
 * - تقرير شامل للشركة (ملخصات مالية + إحصائيات) + جدول مختصر للموظفين
 */
exports.generateCompanyPDF = async (req, res) => {
  const { year, month, branchId, lang = 'ar', topLimit } = req.query;
  const t = { ar: { title: 'تقرير الشركة الشهري', generatedAt: 'تم إنشاء التقرير في' }, en: { title: 'Company Monthly Report', generatedAt: 'Generated at' } }[lang] || {};
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  try {
    if (!year || !month) return res.status(400).json({ message: 'year و month مطلوبين' });

    const report = await buildCompanyMonthReport({ year, month, branchId, topLimit: Number(topLimit) || 10 });

    const doc = new PDFDocument({ size: 'A4', margins:{top:50,bottom:50,left:50,right:50}, bufferPages: true });
    res.setHeader('Content-Type', 'application/pdf');
    const filename = `company_report_${year}-${String(month).padStart(2,'0')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(filename));
    doc.pipe(res);

    // font
    if (lang === 'ar' && fs.existsSync(fontPath)) { try { doc.registerFont('Cairo', fontPath); doc.font('Cairo'); } catch(e){ doc.font('Helvetica'); } } else doc.font('Helvetica');

    // header
    doc.fontSize(18).fillColor('#2c3e50').text(t.title, { align: 'center' });
    doc.moveDown(0.4);
    doc.fontSize(9).fillColor('gray').text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align: 'center' });
    doc.moveDown(1);

    // totals
    const tot = report.totals || {};
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'الإجماليات' : 'Totals', { underline: true });
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('black');
    doc.text(`${lang === 'ar' ? 'إجمالي الرواتب الأساسية' : 'Base Salary Total'}: ${Number(tot.baseSalary||0).toFixed(2)}`);
    doc.text(`${lang === 'ar' ? 'إجمالي صافي الرواتب' : 'Net Salary Total'}: ${Number(tot.netSalary||0).toFixed(2)}`);
    doc.text(`${lang === 'ar' ? 'إجمالي الخصومات' : 'Total Deductions'}: ${Number(tot.totalDeductions||0).toFixed(2)}`);
    doc.moveDown(0.6);

    // short employees table (name, netSalary, unpaidDays)
    doc.fontSize(12).fillColor('#2c3e50').text(lang === 'ar' ? 'الموظفين' : 'Employees', { underline: true });
    doc.moveDown(0.3);

    const tableLeft = 40;
    const cols = [200, 90, 80];
    const headers = [ lang === 'ar' ? 'الموظف' : 'Employee', lang === 'ar' ? 'صافي الراتب' : 'Net salary', lang === 'ar' ? 'أيام غير مدفوعة' : 'Unpaid days' ];
    let y = doc.y;
    doc.fontSize(9).fillColor('white').font('Helvetica-Bold');
    headers.forEach((h,i) => {
      const x = tableLeft + cols.slice(0,i).reduce((a,b)=>a+b,0);
      doc.rect(x, y, cols[i], 18).fill('#2c3e50');
      doc.text(h, x+4, y+4, { width: cols[i]-6 });
    });
    y += 18;
    doc.font('Helvetica').fillColor('black').fontSize(9);

    for (const emp of report.employees.slice(0, 200)) {
      if (y > doc.page.height - 100) { doc.addPage(); y = 60; }
      const name = emp.name || '-';
      const net = emp.payroll?.netSalary ? Number(emp.payroll.netSalary).toFixed(2) : '-';
      const unpaid = emp.payroll?.payrollUnpaidDays ?? 0;
      const cells = [name, net, unpaid];
      cells.forEach((c,i) => {
        const x = tableLeft + cols.slice(0,i).reduce((a,b)=>a+b,0);
        doc.rect(x, y, cols[i], 16).stroke();
        doc.text(String(c), x+4, y+3, { width: cols[i]-6 });
      });
      y += 16;
    }

    // footer pages
    const pageCount = doc.bufferedPageRange().count;
    for (let i=0;i<pageCount;i++){
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('gray').text(`${lang === 'ar' ? 'الصفحة' : 'Page'} ${i+1} / ${pageCount}`, 50, doc.page.height-40, { align: 'center' });
    }

    doc.end();
  } catch (err) {
    console.error('generateCompanyPDF error:', err);
    res.status(500).json({ message: 'Failed to generate company PDF', error: err.message });
  }
};


/**
 * generateCompanyAttendancePDF
 * - تقرير حضور جماعي (مختصر): لكل موظف: workingDays, absentDays, totalLateMinutes
 */
exports.generateCompanyAttendancePDF = async (req, res) => {
  const { year, month, branchId, lang = 'ar', topLimit } = req.query;
  const t = { ar: { title: 'تقرير حضور - الشركة', generatedAt: 'تم إنشاء التقرير في' }, en: { title:'Company Attendance Report', generatedAt:'Generated at' } }[lang] || {};
  moment.locale(lang === 'ar' ? 'ar' : 'en');

  try {
    if (!year || !month) return res.status(400).json({ message: 'year و month مطلوبين' });
    const report = await buildCompanyMonthReport({ year, month, branchId, topLimit: Number(topLimit) || 10 });

    const doc = new PDFDocument({ size: 'A4', margins:{top:50,bottom:50,left:50,right:50}, bufferPages:true });
    res.setHeader('Content-Type','application/pdf');
    const filename = `company_attendance_${year}-${String(month).padStart(2,'0')}.pdf`;
    res.setHeader('Content-Disposition', contentDisposition(filename));
    doc.pipe(res);

    if (lang === 'ar' && fs.existsSync(fontPath)) { try { doc.registerFont('Cairo', fontPath); doc.font('Cairo'); } catch(e){ doc.font('Helvetica'); } } else doc.font('Helvetica');

    doc.fontSize(18).fillColor('#2c3e50').text(t.title, { align: 'center' });
    doc.moveDown(0.4);
    doc.fontSize(9).fillColor('gray').text(`${t.generatedAt}: ${moment().format('YYYY-MM-DD HH:mm')}`, { align:'center' });
    doc.moveDown(1);

    // table
    const tableLeft = 40;
    const cols = [200, 90, 90];
    const headers = [ lang === 'ar' ? 'الموظف' : 'Employee', lang === 'ar' ? 'أيام العمل' : 'Working days', lang === 'ar' ? 'إجمالي دقائق التأخير' : 'Total late (min)' ];
    let y = doc.y;
    doc.fontSize(9).fillColor('white').font('Helvetica-Bold');
    headers.forEach((h,i) => {
      const x = tableLeft + cols.slice(0,i).reduce((a,b)=>a+b,0);
      doc.rect(x, y, cols[i], 18).fill('#2c3e50');
      doc.text(h, x+4, y+4, { width: cols[i]-6 });
    });
    y += 18;
    doc.font('Helvetica').fillColor('black').fontSize(9);

    for (const emp of report.employees) {
      if (y > doc.page.height - 100) { doc.addPage(); y = 60; }
      const name = emp.name || '-';
      const w = emp.metrics?.workingDays ?? 0;
      const late = emp.metrics?.totalLateMinutes ?? 0;
      const vals = [name, w, late];
      vals.forEach((v,i) => {
        const x = tableLeft + cols.slice(0,i).reduce((a,b)=>a+b,0);
        doc.rect(x, y, cols[i], 16).stroke();
        doc.text(String(v), x+4, y+3, { width: cols[i]-6 });
      });
      y += 16;
    }

    // footer
    const pageCount = doc.bufferedPageRange().count;
    for (let i=0;i<pageCount;i++){
      doc.switchToPage(i);
      doc.fontSize(9).fillColor('gray').text(`${lang === 'ar' ? 'الصفحة' : 'Page'} ${i+1} / ${pageCount}`, 50, doc.page.height-40, { align: 'center' });
    }

    doc.end();
  } catch (err) {
    console.error('generateCompanyAttendancePDF error:', err);
    res.status(500).json({ message: 'Failed to generate company attendance PDF', error: err.message });
  }
};
