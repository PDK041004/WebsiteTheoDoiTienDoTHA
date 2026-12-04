const path = require("path");
const Account = require(path.join(__dirname, "..", "models", "Account"));
const OTP = require(path.join(__dirname, "..", "models", "OTP"));
const bcrypt = require("bcrypt");
const otpGenerator = require("otp-generator")
const jwt = require("jsonwebtoken");

/* ================== Đăng nhập ================== */
const handleSignIn = async (req, res) => {
   const { userName, password } = req.body;
   if (!userName || !password) {
      return res.status(400).json({ message: "Username and password are required." });
   }

   const account = await Account.findOne({ userName }).exec();
   if(!account) return res.status(401).json({ message: "Invalid password or account." });

   const match = await bcrypt.compare(password, account.password);
   if(match) {
      const otp = await otpGenerator.generate(6, {
         digits: true,
         upperCaseAlphabets: false,
         lowerCaseAlphabets: false,
         specialChars: false
      });
      const hashedOtp = await bcrypt.hash(otp, 10);

      const newOtp = await OTP.create({
         account: account._id,
         otp: hashedOtp,
         expiryTime: new Date(Date.now() + 5 * 60 * 1000)
      });

      account.otp = newOtp._id;
      await account.save();

      console.log(`User "${userName}"'s OTP: ${otp}`);

      res.status(200).json({
         message: `An OTP has been sent to your phone number (*******${account.phoneNumber.slice(-3)})`,
         role: account.role,
         requireOTP: true
      });
   } else return res.status(401).json({ message: "Invalid password or account." });
};

const verifyOTP = async (req, res) => {
   const { userName, otp } = req.body;
   if(!userName || !otp) return res.status(401).json({ message: "Missing required fields."});

   try {
      const account = await Account.findOne({ userName }).exec();
      const existingOtp = await OTP.findOne({ account: account._id }).sort({ createdAt: -1 }).exec();
      const match = await bcrypt.compare(otp, existingOtp.otp);

      if(match) {
         if(existingOtp.expiryTime < new Date()) return res.status(401).json({ message: "OTP expired." });

         const accessToken = jwt.sign(
            { "userName": account.userName },
            process.env.ACCESS_TOKEN,
            { expiresIn: "5m" }
         );

         const refreshToken = jwt.sign(
            { "userName": account.userName },
            process.env.REFRESH_TOKEN,
            { expiresIn: "1d" }
         );

         await Account.updateOne({ _id: account._id }, { refreshToken });
         await OTP.deleteMany({ account: account._id })

         res.cookie("jwt", refreshToken, { httpOnly: true, sameSite: "None", secure: true, maxAge: 24 * 60 * 60 * 1000 });

         console.log(`User "${userName}" has signed in successfully!`);

         res.status(200).json({ accessToken: accessToken, message: "Sign-in successful!", role: account.role });
      } else return res.status(401).json({ message: "OTP is incorrect." });
   } catch(error) {
      res.status(500).json({ message: error.message });
   }
}

module.exports = {
   handleSignIn,
   verifyOTP
};