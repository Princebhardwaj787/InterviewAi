import Company from "../models/Company.js";

export const getCompanies = async (_req, res, next) => {
  try {
    const companies = await Company.find().sort({ name: 1 });

    return res.status(200).json({
      success: true,
      message: "Companies retrieved successfully",
      data: { companies },
    });
  } catch (error) {
    next(error);
  }
};
