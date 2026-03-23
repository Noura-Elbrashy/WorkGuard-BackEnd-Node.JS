//no need

// const ExcelJS = require("exceljs");
// const User = require("../models/User");
// const Attendance = require("../models/Attendance");
// const moment = require("moment");

// exports.generateUserExcel = async (req, res) => {
//   try {
//     const { userId } = req.params;

//     // Find user and populate branches
//     const user = await User.findById(userId).populate("branches", "name");
//     if (!user) {
//       return res.status(404).json({ message: "الموظف غير موجود" });
//     }

//     // Get attendance records
//     const attendance = await Attendance.find({ user: userId })
//       .populate('branch', 'name')
//       .sort({ checkInTime: -1 });

//     // Create workbook and worksheet
//     const workbook = new ExcelJS.Workbook();
//     const worksheet = workbook.addWorksheet("تقرير الحضور");

//     // Set worksheet properties
//     worksheet.properties.defaultRowHeight = 20;

//     // Add header information
//     worksheet.mergeCells('A1:H1');
//     worksheet.getCell('A1').value = `تقرير الحضور والانصراف - ${user.name}`;
//     worksheet.getCell('A1').font = { size: 16, bold: true };
//     worksheet.getCell('A1').alignment = { horizontal: 'center' };

//     worksheet.mergeCells('A2:H2');
//     worksheet.getCell('A2').value = `الإيميل: ${user.email} | الراتب: ${user.salary || 'غير محدد'}`;
//     worksheet.getCell('A2').font = { size: 12 };
//     worksheet.getCell('A2').alignment = { horizontal: 'center' };

//     // Handle branches
//     const branchNames = user.branches && Array.isArray(user.branches) 
//       ? user.branches.map(b => b.name || b).join(', ')
//       : (user.branches?.name || 'غير محدد');
    
//     worksheet.mergeCells('A3:H3');
//     worksheet.getCell('A3').value = `الفرع/الأفرع: ${branchNames}`;
//     worksheet.getCell('A3').font = { size: 12 };
//     worksheet.getCell('A3').alignment = { horizontal: 'center' };

//     // Add empty row
//     worksheet.addRow([]);

//     // Define columns
//     worksheet.columns = [
//       { header: "التاريخ", key: "date", width: 15 },
//       { header: "الفرع", key: "branch", width: 15 },
//       { header: "وقت الدخول", key: "checkIn", width: 15 },
//       { header: "وقت الخروج", key: "checkOut", width: 15 },
//       { header: "مدة العمل (دقائق)", key: "duration", width: 20 },
//       { header: "دقائق التأخير", key: "lateMinutes", width: 15 },
//       { header: "دقائق الخروج المبكر", key: "earlyLeave", width: 20 },
//       { header: "الحالة", key: "status", width: 15 }
//     ];

//     // Style headers
//     const headerRow = worksheet.getRow(5);
//     headerRow.font = { bold: true };
//     headerRow.fill = {
//       type: 'pattern',
//       pattern: 'solid',
//       fgColor: { argb: 'FFE0E0E0' }
//     };

//     // Add attendance data
//     if (attendance.length === 0) {
//       worksheet.addRow(['لا توجد سجلات حضور', '', '', '', '', '', '', '']);
//     } else {
//       attendance.forEach((item) => {
//         const date = item.checkInTime ? moment(item.checkInTime).format("YYYY-MM-DD") : "غير محدد";
//         const checkIn = item.checkInTime ? moment(item.checkInTime).format("HH:mm") : "لم يسجل";
//         const checkOut = item.checkOutTime ? moment(item.checkOutTime).format("HH:mm") : "لم يسجل";
//         const branch = item.branch?.name || "غير محدد";
//         const status = item.dayStatus || "غير محدد";
        
//         worksheet.addRow({
//           date: date,
//           branch: branch,
//           checkIn: checkIn,
//           checkOut: checkOut,
//           duration: item.durationMinutes || 0,
//           lateMinutes: item.lateMinutes || 0,
//           earlyLeave: item.earlyLeaveMinutes || 0,
//           status: status
//         });
//       });

//       // Add statistics at the end
//       worksheet.addRow([]); // Empty row
      
//       const totalRecords = attendance.length;
//       const workingDays = attendance.filter(record => record.dayStatus === 'working').length;
//       const absentDays = attendance.filter(record => record.dayStatus === 'absent').length;
//       const totalLateMinutes = attendance.reduce((sum, record) => sum + (record.lateMinutes || 0), 0);
//       const totalEarlyLeaveMinutes = attendance.reduce((sum, record) => sum + (record.earlyLeaveMinutes || 0), 0);
//       const totalWorkMinutes = attendance.reduce((sum, record) => sum + (record.durationMinutes || 0), 0);

//       // Add statistics
//       worksheet.addRow(['الإحصائيات:', '', '', '', '', '', '', '']);
//       worksheet.addRow([`إجمالي السجلات: ${totalRecords}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`أيام العمل: ${workingDays}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`أيام الغياب: ${absentDays}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`إجمالي دقائق العمل: ${totalWorkMinutes}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`إجمالي ساعات العمل: ${Math.round((totalWorkMinutes / 60) * 100) / 100}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`إجمالي دقائق التأخير: ${totalLateMinutes}`, '', '', '', '', '', '', '']);
//       worksheet.addRow([`إجمالي دقائق الخروج المبكر: ${totalEarlyLeaveMinutes}`, '', '', '', '', '', '', '']);

//       // Style statistics section
//       const statsStartRow = worksheet.lastRow.number - 7;
//       for (let i = statsStartRow; i <= worksheet.lastRow.number; i++) {
//         worksheet.getRow(i).font = { bold: true };
//         worksheet.getRow(i).fill = {
//           type: 'pattern',
//           pattern: 'solid',
//           fgColor: { argb: 'FFF0F8FF' }
//         };
//       }
//     }

//     // Add borders to all cells with data
//     worksheet.eachRow((row, rowNumber) => {
//       if (rowNumber >= 5) { // Start from headers
//         row.eachCell((cell, colNumber) => {
//           cell.border = {
//             top: { style: 'thin' },
//             left: { style: 'thin' },
//             bottom: { style: 'thin' },
//             right: { style: 'thin' }
//           };
//         });
//       }
//     });

//     // Add generation timestamp
//     worksheet.addRow([]);
//     worksheet.addRow([`تم إنشاء التقرير في: ${moment().format("YYYY-MM-DD HH:mm")}`, '', '', '', '', '', '', '']);

//     // Set response headers
//     res.setHeader(
//       "Content-Disposition",
//       `attachment; filename=${user.name}_report_${moment().format('YYYY-MM-DD')}.xlsx`
//     );
//     res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

//     // Write to response
//     await workbook.xlsx.write(res);
//     res.end();
    
//   } catch (err) {
//     console.error('خطأ في توليد تقرير Excel:', err);
//     res.status(500).json({ message: "فشل توليد تقرير Excel", error: err.message });
//   }
// };

// controllers/reportExcelController.js

const ExcelJS = require('exceljs');
const moment = require('moment');
const contentDisposition = require('content-disposition');
const buildCompanyMonthReport = require("../helpers/buildCompanyMonthReport");

const buildUserReportData = require('../helpers/buildUserReportData');
const User = require('../models/User');
const safeString = (v) => (v === undefined || v === null ? '' : String(v));


//1) تقرير فردي لموظف واحد
exports.generateUserExcel = async (req, res) => {
  const { userId } = req.params;
  const {
    from,
    to,
    year,
    month,
    lang = 'ar',
    limit = 5000, // حد أقصى لعدد سجلات الحضور في شيت Attendance
  } = req.query;

  const rowsLimit = Number(limit) || 5000;

  try {
    const userExists = await User.exists({ _id: userId });
    if (!userExists) {
      return res.status(404).json({ message: 'User not found' });
    }

    const data = await buildUserReportData({ userId, from, to, year, month });

    const {
      userBasic,
      period: p,
      attendanceStats,
      days,
      attendanceRecords,
      payroll,
    } = data;

    const workbook = new ExcelJS.Workbook();
    const fileName = `${userBasic.name || 'user'}_attendance_payroll_${moment().format('YYYY-MM-DD')}.xlsx`;

    // 📊 Sheet 1: Summary
    const summarySheet = workbook.addWorksheet('Summary');

    summarySheet.columns = [
      { header: 'Field', key: 'field', width: 35 },
      { header: 'Value', key: 'value', width: 50 },
    ];

    summarySheet.addRow({
      field: 'Employee',
      value: userBasic.name,
    });
    summarySheet.addRow({
      field: 'Email',
      value: userBasic.email || '-',
    });
    summarySheet.addRow({
      field: 'Branches',
      value:
        (userBasic.branches || [])
          .map((b) => b.name)
          .filter(Boolean)
          .join(', ') || '-',
    });
    summarySheet.addRow({
      field: 'Base Salary',
      value: userBasic.salary,
    });
    if (userBasic.hireDate) {
      summarySheet.addRow({
        field: 'Hire Date',
        value: moment(userBasic.hireDate).format('YYYY-MM-DD'),
      });
    }
    summarySheet.addRow({
      field: 'Period',
      value: p.label,
    });
    summarySheet.addRow({});
    summarySheet.addRow({
      field: 'Working Days',
      value: attendanceStats.workingDays,
    });
    summarySheet.addRow({
      field: 'Paid Leave Days',
      value: attendanceStats.paidLeaveDays,
    });
    summarySheet.addRow({
      field: 'Unpaid Leave Days',
      value: attendanceStats.unpaidLeaveDays,
    });
    summarySheet.addRow({
      field: 'Absent Days',
      value: attendanceStats.absentDays,
    });
    summarySheet.addRow({
      field: 'Off Days',
      value: attendanceStats.offDays,
    });
    summarySheet.addRow({
      field: 'Invalid Days',
      value: attendanceStats.invalidDays,
    });
    summarySheet.addRow({
      field: 'Total Late Minutes',
      value: attendanceStats.totalLateMinutes,
    });
    summarySheet.addRow({
      field: 'Total Early Leave Minutes',
      value: attendanceStats.totalEarlyLeaveMinutes,
    });
    summarySheet.addRow({
      field: 'Total Transit Deduction Minutes',
      value: attendanceStats.totalTransitDeductionMinutes,
    });
    summarySheet.addRow({
      field: 'Total Work Hours',
      value: attendanceStats.totalWorkHours,
    });

    if (payroll && payroll.items && payroll.items.length) {
      const pt = payroll.totals;
      summarySheet.addRow({});
      summarySheet.addRow({
        field: 'Payroll Mode',
        value: payroll.mode,
      });
      summarySheet.addRow({
        field: 'Total Base Salary in Period',
        value: pt.totalBaseSalary,
      });
      summarySheet.addRow({
        field: 'Total Net Salary in Period',
        value: pt.totalNetSalary,
      });
      summarySheet.addRow({
        field: 'Total Deductions in Period',
        value: pt.totalDeductions,
      });
      summarySheet.addRow({
        field: 'Absence Deduction',
        value: pt.totalAbsenceDeduction,
      });
      summarySheet.addRow({
        field: 'Late Deduction',
        value: pt.totalLateDeduction,
      });
      summarySheet.addRow({
        field: 'Early Leave Deduction',
        value: pt.totalEarlyDeduction,
      });
      summarySheet.addRow({
        field: 'Transit Deduction',
        value: pt.totalTransitDeduction,
      });
    }

    // شوية تنسيق بسيط للعنوان
    summarySheet.getColumn('field').font = { bold: true };

    // 📅 Sheet 2: Days Summary (يوم بيوم)
    const daysSheet = workbook.addWorksheet('DaysSummary');
    daysSheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Weekday', key: 'weekday', width: 12 },
      { header: 'Day Type', key: 'dayType', width: 15 },
      { header: 'Is Working Day', key: 'isWorkingDay', width: 15 },
      { header: 'Late Minutes', key: 'lateMinutes', width: 15 },
      { header: 'Early Leave Minutes', key: 'earlyLeaveMinutes', width: 20 },
      { header: 'Transit Deduction Minutes', key: 'transitDeductionMinutes', width: 25 },
      { header: 'Work Hours', key: 'workHours', width: 12 },
    ];

    days.forEach((d) => {
      daysSheet.addRow({
        date: d.date,
        weekday: d.weekday,
        dayType: d.dayType,
        isWorkingDay: d.isWorkingDay,
        lateMinutes: d.lateMinutes,
        earlyLeaveMinutes: d.earlyLeaveMinutes,
        transitDeductionMinutes: d.transitDeductionMinutes,
        workHours: d.workHours,
      });
    });

    // 🧾 Sheet 3: Attendance (السجلات التفصيلية)
    const attendanceSheet = workbook.addWorksheet('Attendance');

    attendanceSheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Weekday', key: 'weekday', width: 12 },
      { header: 'Branch', key: 'branch', width: 20 },
      { header: 'Check-In', key: 'checkIn', width: 12 },
      { header: 'Check-Out', key: 'checkOut', width: 12 },
      { header: 'Late Minutes', key: 'lateMinutes', width: 15 },
      { header: 'Early Leave Minutes', key: 'earlyLeaveMinutes', width: 20 },
      { header: 'Transit Deduction Minutes', key: 'transitDeductionMinutes', width: 25 },
      { header: 'Day Status', key: 'dayStatus', width: 15 },
      { header: 'Duration Minutes', key: 'durationMinutes', width: 18 },
    ];

    const limitedAtt = attendanceRecords.slice(0, rowsLimit);

    limitedAtt.forEach((att) => {
      const d = att.checkInTime
        ? moment(att.checkInTime).format('YYYY-MM-DD')
        : '-';
      const weekday = att.checkInTime
        ? new Date(att.checkInTime).toLocaleDateString('en-US', {
            weekday: 'long',
          })
        : '-';
      const branch = att.branch?.name || '-';
      const ci = att.checkInTime
        ? moment(att.checkInTime).format('HH:mm')
        : '-';
      const co = att.checkOutTime
        ? moment(att.checkOutTime).format('HH:mm')
        : '-';

      attendanceSheet.addRow({
        date: d,
        weekday,
        branch,
        checkIn: ci,
        checkOut: co,
        lateMinutes: att.lateMinutes || 0,
        earlyLeaveMinutes: att.earlyLeaveMinutes || 0,
        transitDeductionMinutes: att.transitDeductionMinutes || 0,
        dayStatus: att.dayStatus || '-',
        durationMinutes: att.durationMinutes || 0,
      });
    });

    // 🧮 لو عندك Payroll mode = 'year' وحابة تعرضي كل شهر لوحده
    if (payroll && payroll.items && payroll.items.length) {
      const payrollSheet = workbook.addWorksheet('PayrollItems');
      payrollSheet.columns = [
        { header: 'Year', key: 'year', width: 8 },
        { header: 'Month', key: 'month', width: 8 },
        { header: 'Base Salary', key: 'baseSalary', width: 15 },
        { header: 'Expected Working Days', key: 'expectedWorkingDays', width: 22 },
        { header: 'Actual Working Days', key: 'actualWorkingDays', width: 20 },
        { header: 'Unpaid Days', key: 'unpaidDays', width: 15 },
        { header: 'Absence Deduction', key: 'absenceDeduction', width: 18 },
        { header: 'Late Deduction', key: 'lateDeduction', width: 15 },
        { header: 'Early Deduction', key: 'earlyDeduction', width: 15 },
        { header: 'Transit Deduction', key: 'transitDeduction', width: 18 },
        { header: 'Total Deductions', key: 'totalDeductions', width: 18 },
        { header: 'Net Salary', key: 'netSalary', width: 15 },
      ];

      payroll.items.forEach((p) => {
        payrollSheet.addRow({
          year: p.period.year,
          month: p.period.month,
          baseSalary: p.baseSalary,
          expectedWorkingDays: p.expectedWorkingDays,
          actualWorkingDays: p.actualWorkingDays,
          unpaidDays: p.payrollUnpaidDays,
          absenceDeduction: p.absenceDeduction,
          lateDeduction: p.lateDeduction,
          earlyDeduction: p.earlyDeduction,
          transitDeduction: p.transitDeduction,
          totalDeductions: p.totalDeductions,
          netSalary: p.netSalary,
        });
      });
    }

    // إعداد الهيدر
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', contentDisposition(fileName));

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('Error generating user Excel report:', err);
    return res.status(500).json({
      message: 'Failed to generate Excel report',
      error: err.message,
    });
  }
};

// 2) تقرير رواتب/حضور شهري جماعي (شركة / فرع)
//    + Top 10 Late + Top 10 Committed
exports.generateCompanyPayrollExcel = async (req, res) => {
  try {
    const { year, month, branchId, topLimit } = req.query;
    const top = Number(topLimit) || 10;

    if (!year || !month) {
      return res
        .status(400)
        .json({ message: "year و month مطلوبين للتقرير الجماعي" });
    }

    const report = await buildCompanyMonthReport({
      year,
      month,
      branchId,
      topLimit: top,
    });

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "HR System";
    workbook.created = new Date();

    // -------- Sheet 1: Payroll Summary --------
    const payrollSheet = workbook.addWorksheet("Payroll");

    payrollSheet.columns = [
      { header: "الموظف", key: "name", width: 20 },
      { header: "الإيميل", key: "email", width: 25 },
      { header: "الفروع", key: "branches", width: 30 },
      { header: "الراتب الأساسي", key: "baseSalary", width: 15 },
      { header: "صافي الراتب", key: "netSalary", width: 15 },
      { header: "أيام العمل المتوقعة", key: "expectedWorkingDays", width: 18 },
      { header: "أيام العمل الفعلية", key: "actualWorkingDays", width: 18 },
      { header: "أيام غير مدفوعة", key: "unpaidDays", width: 15 },
      { header: "دقائق التأخير", key: "lateMinutes", width: 15 },
      { header: "دقائق الانصراف المبكر", key: "earlyMinutes", width: 20 },
      { header: "دقائق خصم التنقل", key: "transitMinutes", width: 18 },
      { header: "خصم الغياب", key: "absenceDeduction", width: 15 },
      { header: "خصم التأخير", key: "lateDeduction", width: 15 },
      { header: "خصم الانصراف المبكر", key: "earlyDeduction", width: 18 },
      { header: "خصم التنقل", key: "transitDeduction", width: 15 },
      { header: "إجمالي الخصومات", key: "totalDeductions", width: 18 },
    ];

    report.employees.forEach((emp) => {
      const p = emp.payroll;
      payrollSheet.addRow({
        name: emp.name,
        email: emp.email,
        branches: (emp.branches || []).map((b) => b.name).join(", "),
        baseSalary: p.baseSalary,
        netSalary: p.netSalary,
        expectedWorkingDays: p.expectedWorkingDays,
        actualWorkingDays: p.actualWorkingDays,
        unpaidDays: p.payrollUnpaidDays,
        lateMinutes: emp.metrics.totalLateMinutes,
        earlyMinutes: emp.metrics.totalEarlyMinutes,
        transitMinutes: emp.metrics.totalTransitDeductionMinutes,
        absenceDeduction: p.absenceDeduction,
        lateDeduction: p.lateDeduction,
        earlyDeduction: p.earlyDeduction,
        transitDeduction: p.transitDeduction,
        totalDeductions: p.totalDeductions,
      });
    });

    // -------- Sheet 2: Top Late --------
    const topLateSheet = workbook.addWorksheet("Top Late");

    topLateSheet.columns = [
      { header: "الموظف", key: "name", width: 20 },
      { header: "الإيميل", key: "email", width: 25 },
      { header: "دقائق التأخير", key: "lateMinutes", width: 18 },
      { header: "أيام العمل", key: "workingDays", width: 15 },
      { header: "أيام غير مدفوعة", key: "unpaidLeaveDays", width: 18 },
    ];

    report.topLate.forEach((emp) => {
      topLateSheet.addRow({
        name: emp.name,
        email: emp.email,
        lateMinutes: emp.metrics.totalLateMinutes,
        workingDays: emp.metrics.workingDays,
        unpaidLeaveDays: emp.metrics.unpaidLeaveDays,
      });
    });

    // -------- Sheet 3: Top Committed --------
    const topCommittedSheet = workbook.addWorksheet("Top Committed");

    topCommittedSheet.columns = [
      { header: "الموظف", key: "name", width: 20 },
      { header: "الإيميل", key: "email", width: 25 },
      { header: "أيام العمل", key: "workingDays", width: 15 },
      { header: "أيام غير مدفوعة", key: "unpaidLeaveDays", width: 18 },
      { header: "دقائق التأخير", key: "lateMinutes", width: 18 },
      { header: "دقائق الانصراف المبكر", key: "earlyMinutes", width: 20 },
    ];

    report.topCommitted.forEach((emp) => {
      topCommittedSheet.addRow({
        name: emp.name,
        email: emp.email,
        workingDays: emp.metrics.workingDays,
        unpaidLeaveDays: emp.metrics.unpaidLeaveDays,
        lateMinutes: emp.metrics.totalLateMinutes,
        earlyMinutes: emp.metrics.totalEarlyMinutes,
      });
    });

    // -------- Sheet 4: Company Totals --------
    const totalsSheet = workbook.addWorksheet("Totals");

    totalsSheet.addRow(["السنة", report.period.year]);
    totalsSheet.addRow(["الشهر", report.period.month]);
    totalsSheet.addRow(["فرع", report.branchId === "all" ? "كل الفروع" : report.branchId]);
    totalsSheet.addRow([]);
    totalsSheet.addRow(["إجمالي الرواتب الأساسية", report.totals.baseSalary]);
    totalsSheet.addRow(["إجمالي صافي الرواتب", report.totals.netSalary]);
    totalsSheet.addRow(["إجمالي الخصومات", report.totals.totalDeductions]);
    totalsSheet.addRow(["خصم الغياب", report.totals.absenceDeduction]);
    totalsSheet.addRow(["خصم التأخير", report.totals.lateDeduction]);
    totalsSheet.addRow(["خصم الانصراف المبكر", report.totals.earlyDeduction]);
    totalsSheet.addRow(["خصم التنقل", report.totals.transitDeduction]);
    totalsSheet.addRow([]);
    totalsSheet.addRow(["أيام العمل (كل الموظفين)", report.totals.workingDays]);
    totalsSheet.addRow(["أيام إجازة مدفوعة", report.totals.paidLeaveDays]);
    totalsSheet.addRow(["أيام إجازة غير مدفوعة", report.totals.unpaidLeaveDays]);
    totalsSheet.addRow(["أيام غياب", report.totals.absentDays]);
    totalsSheet.addRow(["أيام Off", report.totals.offDays]);
    totalsSheet.addRow(["أيام invalid", report.totals.invalidDays]);

    // Response headers
    const fileName = `company_payroll_${year}-${String(month).padStart(
      2,
      "0"
    )}.xlsx`;

    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(fileName)}"`
    );

    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error("generateCompanyPayrollExcel error:", err);
    res.status(500).json({
      message: "فشل توليد تقرير الرواتب الجماعي",
      error: err.message,
    });
  }
};
// --------------------
// Additional Excel endpoints (real implementations)
// --------------------
// generateUserAttendanceExcel
exports.generateUserAttendanceExcel = async (req, res) => {
  const { userId } = req.params;
  const { from, to, year, month, lang = 'ar', limit = 10000 } = req.query;
  try {
    const data = await buildUserReportData({ userId, from, to, year, month });
    const { userBasic, period, attendanceRecords, days, attendanceStats } = data;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'HR System';
    workbook.created = new Date();
    const fileName = `${userBasic.name || 'user'}_attendance_${moment().format('YYYY-MM-DD')}.xlsx`;

    // Summary sheet
    const summary = workbook.addWorksheet('Summary');
    summary.columns = [{ header: 'Field', key: 'field', width: 35 }, { header: 'Value', key:'value', width: 50 }];
    summary.addRow({ field: 'Employee', value: userBasic.name });
    summary.addRow({ field: 'Email', value: userBasic.email || '-' });
    summary.addRow({ field: 'Period', value: period.label });
    summary.addRow({});
    summary.addRow({ field: 'Working Days', value: attendanceStats.workingDays });
    summary.addRow({ field: 'Absent Days', value: attendanceStats.absentDays });
    summary.addRow({ field: 'Total Late Minutes', value: attendanceStats.totalLateMinutes });

    // Days sheet
    const daysSheet = workbook.addWorksheet('Days');
    daysSheet.columns = [
      { header:'Date', key:'date', width:15 },
      { header:'Weekday', key:'weekday', width:12 },
      { header:'DayType', key:'dayType', width:15 },
      { header:'LateMinutes', key:'late', width:15 },
      { header:'EarlyMinutes', key:'early', width:15 },
      { header:'WorkHours', key:'workHours', width:12 },
    ];
    days.forEach(d => daysSheet.addRow({ date: d.date, weekday: d.weekday, dayType: d.dayType, late: d.lateMinutes, early: d.earlyLeaveMinutes, workHours: d.workHours }));

    // Attendance sheet
    const attSheet = workbook.addWorksheet('Attendance');
    attSheet.columns = [
      { header:'Date', key:'date', width:15 },
      { header:'Weekday', key:'weekday', width:12 },
      { header:'Branch', key:'branch', width:20 },
      { header:'CheckIn', key:'ci', width:12 },
      { header:'CheckOut', key:'co', width:12 },
      { header:'Duration', key:'dur', width:15 },
      { header:'Late', key:'late', width:12 },
      { header:'Early', key:'early', width:12 },
      { header:'Status', key:'st', width:12 },
    ];

    const limitedAtt = attendanceRecords.slice(0, Number(limit) || 10000);
    limitedAtt.forEach(att => {
      attSheet.addRow({
        date: att.checkInTime ? moment(att.checkInTime).format('YYYY-MM-DD') : '',
        weekday: att.checkInTime ? new Date(att.checkInTime).toLocaleDateString('en-US',{ weekday:'long'}) : '',
        branch: att.branch?.name || '',
        ci: att.checkInTime ? moment(att.checkInTime).format('HH:mm') : '',
        co: att.checkOutTime ? moment(att.checkOutTime).format('HH:mm') : '',
        dur: att.durationMinutes || 0,
        late: att.lateMinutes || 0,
        early: att.earlyLeaveMinutes || 0,
        st: att.dayStatus || '',
      });
    });

    // headers
    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', contentDisposition(fileName));
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('generateUserAttendanceExcel error:', err);
    res.status(500).json({ message: 'Failed to generate attendance excel', error: err.message });
  }
};


// generateUserPayrollExcel
exports.generateUserPayrollExcel = async (req, res) => {
  const { userId } = req.params;
  const { year, month } = req.query;
  try {
    if (!year || !month) return res.status(400).json({ message:'year و month مطلوبين' });
    const data = await buildUserReportData({ userId, year, month });
    const { userBasic, payroll } = data;
    if (!payroll) return res.status(404).json({ message:'Payroll not available for this period' });

    const workbook = new ExcelJS.Workbook();
    const fileName = `${userBasic.name || 'user'}_payroll_${year}-${String(month).padStart(2,'0')}.xlsx`;
    const sheet = workbook.addWorksheet('Payroll');
    sheet.columns = [
      { header:'Year', key:'year', width:8 },
      { header:'Month', key:'month', width:8 },
      { header:'BaseSalary', key:'base', width:15 },
      { header:'NetSalary', key:'net', width:15 },
      { header:'TotalDeductions', key:'ded', width:18 },
    ];
    payroll.items.forEach(p => sheet.addRow({ year: p.period.year, month: p.period.month, base: p.baseSalary, net: p.netSalary, ded: p.totalDeductions }));

    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', contentDisposition(fileName));
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('generateUserPayrollExcel error:', err);
    res.status(500).json({ message:'Failed to generate payroll excel', error: err.message });
  }
};


// generateCompanyExcel (company full report)
exports.generateCompanyExcel = async (req, res) => {
  try {
    const { year, month, branchId, topLimit } = req.query;
    if (!year || !month) return res.status(400).json({ message:'year و month مطلوبين' });

    const report = await buildCompanyMonthReport({ year, month, branchId, topLimit: Number(topLimit) || 10 });
    const workbook = new ExcelJS.Workbook();
    const fileName = `company_report_${year}-${String(month).padStart(2,'0')}.xlsx`;

    // Totals
    const totalsSheet = workbook.addWorksheet('Totals');
    totalsSheet.addRow(['Year', report.period.year]);
    totalsSheet.addRow(['Month', report.period.month]);
    totalsSheet.addRow(['Branch', report.branchId === 'all' ? 'All' : report.branchId]);
    totalsSheet.addRow([]);
    totalsSheet.addRow(['BaseSalaryTotal', report.totals.baseSalary]);
    totalsSheet.addRow(['NetSalaryTotal', report.totals.netSalary]);
    totalsSheet.addRow(['TotalDeductions', report.totals.totalDeductions]);

    // Employees sheet
    const empSheet = workbook.addWorksheet('Employees');
    empSheet.columns = [
      { header:'Name', key:'name', width:30 },
      { header:'Email', key:'email', width:30 },
      { header:'NetSalary', key:'net', width:15 },
      { header:'WorkingDays', key:'wd', width:12 },
      { header:'LateMinutes', key:'late', width:12 },
    ];
    report.employees.forEach(emp => {
      empSheet.addRow({
        name: emp.name,
        email: emp.email,
        net: emp.payroll?.netSalary ?? '',
        wd: emp.metrics?.workingDays ?? 0,
        late: emp.metrics?.totalLateMinutes ?? 0,
      });
    });

    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', contentDisposition(fileName));
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('generateCompanyExcel error:', err);
    res.status(500).json({ message:'Failed to generate company excel', error: err.message });
  }
};


// generateCompanyAttendanceExcel
exports.generateCompanyAttendanceExcel = async (req, res) => {
  try {
    const { year, month, branchId, topLimit } = req.query;
    if (!year || !month) return res.status(400).json({ message:'year و month مطلوبين' });

    const report = await buildCompanyMonthReport({ year, month, branchId, topLimit: Number(topLimit) || 10 });
    const workbook = new ExcelJS.Workbook();
    const fileName = `company_attendance_${year}-${String(month).padStart(2,'0')}.xlsx`;

    const sheet = workbook.addWorksheet('AttendanceSummary');
    sheet.columns = [
      { header:'Name', key:'name', width:30 },
      { header:'WorkingDays', key:'wd', width:12 },
      { header:'PaidLeave', key:'paid', width:12 },
      { header:'UnpaidLeave', key:'unpaid', width:12 },
      { header:'AbsentDays', key:'abs', width:12 },
      { header:'TotalLateMinutes', key:'late', width:15 },
    ];

    report.employees.forEach(emp => {
      sheet.addRow({
        name: emp.name,
        wd: emp.metrics?.workingDays ?? 0,
        paid: emp.metrics?.paidLeaveDays ?? 0,
        unpaid: emp.metrics?.unpaidLeaveDays ?? 0,
        abs: emp.metrics?.absentDays ?? 0,
        late: emp.metrics?.totalLateMinutes ?? 0,
      });
    });

    res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', contentDisposition(fileName));
    await workbook.xlsx.write(res);
    res.end();
  } catch (err) {
    console.error('generateCompanyAttendanceExcel error:', err);
    res.status(500).json({ message:'Failed to generate company attendance excel', error: err.message });
  }
};

