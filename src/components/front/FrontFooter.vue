<template>
  <footer class="front-footer">
    <div class="footer-container">
      <div class="footer-top">
        <div class="footer-brand">
          <div class="logo-group">
            <span class="logo-box">PS</span>
            <h3>Atelier Boutique</h3>
          </div>
          <p class="brand-bio">
            Une expérience de shopping PrestaShop repensée. Qualité artisanale, 
            service premium et logistique de pointe.
          </p>
          <div class="social-links">
            <span class="social-icon">IG</span>
            <span class="social-icon">TW</span>
            <span class="social-icon">FB</span>
          </div>
        </div>

        <div class="footer-links">
          <h4>Navigation</h4>
          <ul>
            <li><router-link to="/front/products">Catalogue</router-link></li>
            <li><router-link to="/front/cart">Panier</router-link></li>
            <li><router-link to="/front/orders">Suivi Commandes</router-link></li>
          </ul>
        </div>

        <div class="footer-links">
          <h4>Aide & Service</h4>
          <ul>
            <li>Guide des tailles</li>
            <li>Retours & Échanges</li>
            <li>Mentions Légales</li>
          </ul>
        </div>

        <div class="footer-contact">
          <h4>Contactez-nous</h4>
          <p>support@prestashop.local</p>
          <p class="phone">+33 1 84 00 00 00</p>
          <p class="location">Paris, FR</p>
        </div>
      </div>

      <div class="footer-bottom">
        <p>&copy; 2026 PrestaShop Atelier. Développé avec passion.</p>
        <div class="payment-methods">
          <span class="method">VISA</span>
          <span class="method">MC</span>
          <span class="method">PP</span>
        </div>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.front-footer {
  background: #111111;
  color: #ffffff;
  padding: 80px 40px 40px;
  border-top: 8px solid #f6c21a;
}

.footer-container {
  max-width: 1400px;
  margin: 0 auto;
}

/* Footer Top */
.footer-top {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr 1.2fr;
  gap: 60px;
  margin-bottom: 80px;
}

/* Brand Section */
.footer-brand .logo-group {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 25px;
}

.logo-box {
  background: #f6c21a;
  color: #111;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  border-radius: 4px;
}

.footer-brand h3 {
  font-size: 18px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.brand-bio {
  font-size: 13px;
  line-height: 1.6;
  color: #999;
  margin-bottom: 30px;
  max-width: 320px;
}

.social-links {
  display: flex;
  gap: 12px;
}

.social-icon {
  width: 36px;
  height: 36px;
  border: 1px solid #333;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.2s ease;
}

.social-icon:hover {
  background: #f6c21a;
  color: #111;
  border-color: #f6c21a;
}

/* Link Columns */
h4 {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.2em;
  color: #f6c21a;
  margin-bottom: 30px;
  font-weight: 800;
}

ul {
  list-style: none;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 15px;
}

ul a {
  color: #ccc;
  text-decoration: none;
  font-size: 13px;
  font-weight: 600;
  transition: color 0.2s ease;
}

ul a:hover {
  color: #ffffff;
  padding-left: 5px;
}

/* Contact Section */
.footer-contact p {
  font-size: 13px;
  color: #ccc;
  margin-bottom: 10px;
  font-weight: 600;
}

.footer-contact .phone {
  font-size: 16px;
  color: #ffffff;
  font-weight: 800;
}

/* Footer Bottom */
.footer-bottom {
  border-top: 1px solid #222;
  padding-top: 40px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #666;
  font-weight: 600;
}

.payment-methods {
  display: flex;
  gap: 15px;
}

.method {
  background: #222;
  padding: 4px 10px;
  border-radius: 3px;
  font-size: 10px;
  font-weight: 900;
  color: #999;
}

@media (max-width: 1024px) {
  .footer-top { grid-template-columns: 1fr 1fr; gap: 40px; }
}

@media (max-width: 600px) {
  .footer-top { grid-template-columns: 1fr; text-align: center; }
  .footer-brand .logo-group { justify-content: center; }
  .brand-bio { margin: 0 auto 30px; }
  .social-links { justify-content: center; }
  .footer-bottom { flex-direction: column; gap: 20px; }
}
</style>

