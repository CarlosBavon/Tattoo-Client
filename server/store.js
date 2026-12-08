// Picks where files and data live: Cloudinary when CLOUDINARY_URL is set, otherwise the server's disk.
module.exports = process.env.CLOUDINARY_URL ? require("./store-cloud") : require("./store-disk");
