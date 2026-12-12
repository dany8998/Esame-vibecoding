// ---------------------------------------------------------------
// Controlli di accesso ("middleware").
// Si mettono davanti alle rotte che richiedono il login.
// ---------------------------------------------------------------
const { ErroreApp } = require('./utils');

// Solo per i clienti registrati e loggati
function richiediCliente(req, res, next) {
  if (!req.session.customerId) {
    return next(new ErroreApp(401, 'Devi accedere per continuare', 'NON_AUTENTICATO'));
  }
  next();
}

// Solo per il super-user della cassa
function richiediCassa(req, res, next) {
  if (!req.session.staffId) {
    return next(new ErroreApp(401, 'Accesso riservato alla cassa', 'NON_AUTENTICATO'));
  }
  next();
}

module.exports = { richiediCliente, richiediCassa };
