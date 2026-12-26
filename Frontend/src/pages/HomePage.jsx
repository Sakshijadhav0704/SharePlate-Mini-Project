import { useState } from "react";
import { Link } from "react-router-dom";
import {
    ArrowDown,
    ArrowRight,
    CheckCircle2,
    ClipboardCheck,
    HandHeart,
    HeartHandshake,
    Leaf,
    MapPin,
    Menu,
    PackageCheck,
    Search,
    ShieldCheck,
    Sparkles,
    Truck,
    Users,
    Utensils,
    X
} from "lucide-react";
import "./HomePage.css";

const navigation = [
    { label: "Home", href: "#home" },
    { label: "About", href: "#about" },
    { label: "Features", href: "#features" },
    { label: "How it works", href: "#how-it-works" },
    { label: "Contact", href: "#contact" }
];

const features = [
    { icon: Utensils, title: "Food donation management", text: "Give surplus food a clear next step with useful donation details and pickup windows." },
    { icon: ClipboardCheck, title: "NGO food requests", text: "Help community organizations discover available donations and request what they need." },
    { icon: Sparkles, title: "Smarter food matching", text: "Bring local needs and available food closer together through a coordinated marketplace." },
    { icon: MapPin, title: "Donation progress", text: "Keep donors and organizations informed as a food donation moves toward delivery." },
    { icon: Truck, title: "Volunteer coordination", text: "Connect volunteers with pickup and delivery tasks that support their communities." },
    { icon: Leaf, title: "Less food waste", text: "Make sharing usable surplus food a practical part of building a more caring community." }
];

const steps = [
    { number: "01", icon: Utensils, title: "Donate food", text: "Donors share details about surplus food, its quantity and when it can be collected." },
    { number: "02", icon: Search, title: "Request food", text: "Verified NGOs browse available donations and request food for their communities." },
    { number: "03", icon: Truck, title: "Coordinate pickup", text: "Volunteers help coordinate collection and delivery with the people involved." },
    { number: "04", icon: CheckCircle2, title: "Confirm delivery", text: "The receiving NGO confirms the food has arrived and closes the loop." }
];

function HomePage() {
    const [menuOpen, setMenuOpen] = useState(false);
    const closeMenu = () => setMenuOpen(false);

    return (
        <div className="public-home">
            <header className="home-header">
                <div className="home-nav-shell">
                    <Link className="home-brand" to="/" aria-label="SharePlate home" onClick={closeMenu}>
                        <span className="home-brand-mark"><Leaf size={21} strokeWidth={2.4} /></span>
                        <span>Share<span>Plate</span></span>
                    </Link>
                    <button className="home-menu-toggle" type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="home-navigation" onClick={() => setMenuOpen((open) => !open)}>
                        {menuOpen ? <X size={22} /> : <Menu size={22} />}
                    </button>
                    <nav id="home-navigation" className={`home-navigation${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
                        {navigation.map((item) => <a key={item.href} href={item.href} onClick={closeMenu}>{item.label}</a>)}
                        <div className="home-nav-actions">
                            <Link className="home-login-link" to="/login" onClick={closeMenu}>Log in</Link>
                            <Link className="home-register-button" to="/register" onClick={closeMenu}>Join SharePlate <ArrowRight size={15} /></Link>
                        </div>
                    </nav>
                </div>
            </header>

            <main>
                <section className="home-hero" id="home">
                    <div className="home-hero-inner">
                        <div className="home-hero-copy">
                            <span className="home-eyebrow"><span /> Together for a Hunger-Free Community</span>
                            <h1>Share food.<br /><em>Spread hope.</em><br />Reduce waste.</h1>
                            <p className="home-hero-description">Good food deserves a good next stop. SharePlate brings donors, NGOs and volunteers together to move surplus food into the communities that need it.</p>
                            <div className="home-hero-actions">
                                <Link className="home-button home-button-primary" to="/register">Donate food <ArrowRight size={17} /></Link>
                                <a className="home-button home-button-secondary" href="#how-it-works">Find food <ArrowDown size={17} /></a>
                            </div>
                            <div className="home-hero-note"><span className="home-avatar-stack"><i><Leaf size={13} /></i><i><HeartHandshake size={13} /></i><i><Users size={13} /></i></span><span>Many hands. One more meal shared.</span></div>
                        </div>
                        <div className="home-hero-visual">
                            <div className="home-hero-image-frame">
                                <img src="/images/shareplate-hero.jpg" alt="Volunteers preparing and distributing packaged food at a community donation event" />
                                <div className="home-image-caption"><span className="home-caption-icon"><HandHeart size={19} /></span><span><strong>A little extra can go a long way.</strong><small>Make sharing part of the journey.</small></span></div>
                            </div>
                            <div className="home-hero-stamp"><Leaf size={18} /><span>GOOD FOOD<br />GOES FURTHER</span></div>
                            <div className="home-hero-sparkle" aria-hidden="true">✳</div>
                        </div>
                    </div>
                    <div className="home-hero-bottom"><span>Food shared with care</span><span className="home-hero-line" /><span>Communities growing stronger</span><span className="home-hero-scroll">Scroll to explore <ArrowDown size={14} /></span></div>
                </section>

                <section className="home-about home-section" id="about">
                    <div className="home-about-art" aria-hidden="true"><div className="home-about-orbit orbit-one" /><div className="home-about-orbit orbit-two" /><span className="home-about-leaf"><Leaf size={63} strokeWidth={1.25} /></span><span className="home-about-sprout"><Sparkles size={26} /></span><div className="home-about-note"><HeartHandshake size={19} /><span>Sharing brings us<br />closer together.</span></div></div>
                    <div className="home-about-copy"><span className="home-section-kicker">WHY SHAREPLATE</span><h2>A better path for<br /><em>good food.</em></h2><p>Every day, good food can go unused while neighbors need a nourishing meal. SharePlate is a community-focused platform designed to help surplus food find its way to people through the organizations and volunteers already doing the work.</p><p>By making it easier to share, request and coordinate food, we can support local communities and make food waste reduction a shared effort.</p><a className="home-text-link" href="#how-it-works">See how it works <ArrowRight size={16} /></a></div>
                </section>

                <section className="home-features home-section" id="features">
                    <div className="home-section-heading"><span className="home-section-kicker">A COMMUNITY, CONNECTED</span><h2>Small actions. <em>Lasting impact.</em></h2><p>Tools and people working together to make food sharing feel simple, thoughtful and local.</p></div>
                    <div className="home-feature-grid">{features.map(({ icon: Icon, title, text }, index) => <article className="home-feature-card" key={title}><span className="home-feature-icon"><Icon size={21} strokeWidth={1.8} /></span><span className="home-feature-number">0{index + 1}</span><h3>{title}</h3><p>{text}</p><span className="home-feature-accent" /></article>)}</div>
                </section>

                <section className="home-process home-section" id="how-it-works">
                    <div className="home-section-heading"><span className="home-section-kicker">FROM EXTRA TO ESSENTIAL</span><h2>How sharing <em>works.</em></h2><p>A simple community journey, with care at every step.</p></div>
                    <div className="home-steps">{steps.map(({ number, icon: Icon, title, text }, index) => <article className="home-step" key={number}><div className="home-step-top"><span className="home-step-number">{number}</span>{index < steps.length - 1 && <span className="home-step-connector" />}</div><span className="home-step-icon"><Icon size={22} strokeWidth={1.8} /></span><h3>{title}</h3><p>{text}</p></article>)}</div>
                </section>

                <section className="home-cta" aria-labelledby="home-cta-title"><div className="home-cta-decoration cta-decoration-left"><Leaf size={94} strokeWidth={1} /></div><div className="home-cta-copy"><span className="home-section-kicker">THERE’S ROOM FOR EVERYONE</span><h2 id="home-cta-title">Be the reason<br />someone smiles today.</h2><p>Your surplus food can become someone’s next meal. Join SharePlate and make a difference in your community.</p><div className="home-cta-actions"><Link className="home-button home-button-light" to="/register">Become a donor <ArrowRight size={16} /></Link><Link className="home-button home-button-outline" to="/register">Join as an NGO</Link></div></div><div className="home-cta-decoration cta-decoration-right"><ShieldCheck size={117} strokeWidth={0.9} /></div></section>
            </main>

            <footer className="home-footer" id="contact">
                <div className="home-footer-main"><div className="home-footer-brand"><Link className="home-brand" to="/"><span className="home-brand-mark"><Leaf size={21} strokeWidth={2.4} /></span><span>Share<span>Plate</span></span></Link><p>Helping good food find a meaningful next stop. Together, we can nourish communities and reduce waste.</p><span className="home-footer-project"><HeartHandshake size={15} /> A community food redistribution project</span></div><div className="home-footer-links"><div><h3>Explore</h3><a href="#about">About us</a><a href="#features">Our features</a><a href="#how-it-works">How it works</a></div><div><h3>Get involved</h3><Link to="/register">Create an account</Link><Link to="/login">Log in</Link><a href="#home">Back to top</a></div></div><div className="home-footer-contact"><span className="home-footer-contact-icon"><PackageCheck size={19} /></span><span><small>OUR PURPOSE</small><strong>Share more.<br />Waste less.</strong></span></div></div>
                <div className="home-footer-bottom"><span>© {new Date().getFullYear()} SharePlate</span><span>Made for a more generous food system.</span><a href="#home">Back to top ↑</a></div>
            </footer>
        </div>
    );
}

export default HomePage;
