import { Building2, CalendarDays, Headphones, Home, ShieldCheck, UsersRound } from "lucide-react";
import ApartmentLogo from "../common/ApartmentLogo";
import loginBackground from "../../assets/Login.png";
import "../../pages/Login.css";

// Left half of the Login and Signup pages
export default function AuthIntro() {
  return (
    <section
      className="login-intro"
      style={{ "--login-background": `url("${loginBackground}")` }}
    >
      <a className="login-brand" href="/" aria-label="My Apartment home">
        <span className="login-brand-icon">
          <ApartmentLogo size={40} />
        </span>
        <span className="login-brand-copy">
          <b>My</b>
          <strong>Apartment</strong>
          <small>A Better Living. Together.</small>
        </span>
      </a>

      <div className="login-copy">
        <span className="login-pill">
          <Home size={13} style={{ marginRight: 5 }} />
          Smart Living Starts Here
        </span>
        <h1>
          A Smarter Community
          <br />
          for a <span>Brighter Tomorrow</span>
        </h1>
        <p>
          Manage your home, facilities, payments, visitors and more — all in
          one place.
        </p>

        <div className="login-highlights" aria-label="Community features">
          <div>
            <span className="highlight-icon highlight-home">
              <Building2 size={24} />
            </span>
            <b>Easy</b>
            <b>Management</b>
          </div>
          <div>
            <span className="highlight-icon highlight-residents">
              <UsersRound size={24} />
            </span>
            <b>Connected</b>
            <b>Residents</b>
          </div>
          <div>
            <span className="highlight-icon highlight-secure">
              <ShieldCheck size={24} />
            </span>
            <b>Safe &amp;</b>
            <b>Secure</b>
          </div>
          <div>
            <span className="highlight-icon highlight-facilities">
              <CalendarDays size={24} />
            </span>
            <b>Better</b>
            <b>Facilities</b>
          </div>
        </div>
      </div>

      <div className="login-community-stats">
        <div>
          <span className="stat-icon stat-people">
            <UsersRound size={18} />
          </span>
          <p>
            <strong>500+</strong>
            <small>Happy Families</small>
          </p>
        </div>
        <div>
          <span className="stat-icon stat-building">
            <Building2 size={18} />
          </span>
          <p>
            <strong>Modern</strong>
            <small>Living Spaces</small>
          </p>
        </div>
        <div>
          <span className="stat-icon stat-shield">
            <Headphones size={18} />
          </span>
          <p>
            <strong>24/7</strong>
            <small>Security Support</small>
          </p>
        </div>
      </div>
    </section>
  );
}
