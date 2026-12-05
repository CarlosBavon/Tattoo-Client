# Saxon Tattoo: booking + admin kit

server/                      Node API (bookings, cancel, Google admin login, gallery uploads)
src/context/AuthContext.js   login state + automatic admin recognition
src/utils/googleIdentity.js  shared Google sign-in setup
src/components/admin/        Google button, bookings manager, gallery manager
src/components/Navbar.js     shows the Admin button when an admin is signed in
src/pages/Admin.js           the admin page (route /admin)
src/pages/Gallery.js         public gallery, now reads uploads and plays videos
src/pages/Booking.js, CancelBooking.js
src/styles/Booking.css, Admin.css
src/App.js                   routes + AuthProvider
client.env.example           website .env values
