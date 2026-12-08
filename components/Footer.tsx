import Link from 'next/link';
import { Building2, Globe, Shield, Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-[#E8E1D6]/60 text-[#252522] border-t border-[#E8E1D6] mt-24 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Top Directory Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 pb-10 border-b border-[#D6CEC0]">
          <div className="space-y-3">
            <h4 className="font-semibold text-[#252522]">Explore Regions</h4>
            <ul className="space-y-2 text-[#89877F]">
              <li><Link href="/#venues-section" className="hover:underline">Sullia Community Auditoriums</Link></li>
              <li><Link href="/#venues-section" className="hover:underline">Puttur Samudaya Bhavanas</Link></li>
              <li><Link href="/#venues-section" className="hover:underline">Bantwal &amp; Mani Highway Halls</Link></li>
              <li><Link href="/#venues-section" className="hover:underline">Mangalore Wedding Mandapams</Link></li>
              <li><Link href="/availability" className="hover:underline">Dakshina Kannada Venue Calendar</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-[#252522]">Booking Assistance</h4>
            <ul className="space-y-2 text-[#89877F]">
              <li><Link href="/availability" className="hover:underline">Slot Availability Calendar</Link></li>
              <li><Link href="/book" className="hover:underline">Submit Online Reservation</Link></li>
              <li><Link href="/status" className="hover:underline">Track Booking Application</Link></li>
              <li><span className="hover:underline cursor-pointer">Help Centre & FAQs</span></li>
              <li><span className="hover:underline cursor-pointer">Cancellation & Refund Rules</span></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h4 className="font-semibold text-[#252522]">Civic Governance</h4>
            <ul className="space-y-2 text-[#89877F]">
              <li><span className="hover:underline cursor-pointer">BBMP Multi-Venue Guidelines</span></li>
              <li><span className="hover:underline cursor-pointer">Sound & Decibel Limits</span></li>
              <li><span className="hover:underline cursor-pointer">Fire Safety & Green Protocol</span></li>
              <li><span className="hover:underline cursor-pointer">Waste Segregation Rules</span></li>
              <li><span className="hover:underline cursor-pointer">Catering & Kitchen Norms</span></li>
            </ul>
          </div>

          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <img
                src="/logo.webp"
                alt="Venuo logo"
                className="w-7 h-7 rounded-lg object-contain bg-white border border-[#E8E1D6] p-0.5"
              />
              <h4 className="font-semibold text-[#252522]">Venuo Network</h4>
            </div>
            <p className="text-[#89877F] leading-relaxed">
              Dakshina Kannada&apos;s community hall reservation platform across Sullia, Puttur, Bantwal, and Mangalore. Preventing double-bookings through strict slot locks and instant advance payments via Razorpay.
            </p>
            <div className="pt-2">
              <Link
                href="/admin/login"
                className="inline-flex items-center space-x-1.5 font-semibold text-[#B9684D] hover:text-[#A1573F] hover:underline"
              >
                <span>Officer &amp; Admin Login &rarr;</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Legal & Currency Bar */}
        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-[#89877F]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>&copy; {new Date().getFullYear()} Venuo Inc.</span>
            <span>&middot;</span>
            <span className="hover:underline cursor-pointer">Privacy</span>
            <span>&middot;</span>
            <span className="hover:underline cursor-pointer">Terms</span>
            <span>&middot;</span>
            <span className="hover:underline cursor-pointer">Sitemap</span>
            <span>&middot;</span>
            <span className="hover:underline cursor-pointer">Hall Trust & Safety</span>
          </div>

          <div className="flex items-center space-x-4 font-semibold text-[#252522]">
            <div className="flex items-center space-x-1.5 cursor-pointer hover:underline">
              <Globe className="w-4 h-4" />
              <span>English (IN)</span>
            </div>
            <div className="cursor-pointer hover:underline">
              <span>&#8377; INR</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
