/**
 * FinPulse — Aplicación FinTech de Administración de Dinero Personal
 * Arquitectura modular en JavaScript puro con persistencia en localStorage y Chart.js.
 */

'use strict';

(() => {
  // =========================================================================
  // 1. CONSTANTES Y CONFIGURACIÓN
  // =========================================================================
  const STORAGE_KEY = 'finpulse_state_v1';

  const CURRENCIES = {
    USD: { locale: 'en-US', currency: 'USD', decimals: 2, defaultRate: 1 },
    COP: { locale: 'es-CO', currency: 'COP', decimals: 0, defaultRate: 4300 },
    EUR: { locale: 'es-ES', currency: 'EUR', decimals: 2, defaultRate: 0.95 },
    MXN: { locale: 'es-MX', currency: 'MXN', decimals: 2, defaultRate: 20.2 },
    ARS: { locale: 'es-AR', currency: 'ARS', decimals: 2, defaultRate: 1020 },
    GBP: { locale: 'en-GB', currency: 'GBP', decimals: 2, defaultRate: 0.79 },
  };

  // Tasas de cambio respecto a 1 USD (se actualizan en segundo plano si hay conexión)
  const exchangeRates = Object.fromEntries(
    Object.entries(CURRENCIES).map(([code, cfg]) => [code, cfg.defaultRate])
  );

  const CATEGORIES = {
    expense: [
      { id: 'Comida', icon: '🍽️', color: '#f43f5e' },
      { id: 'Vivienda', icon: '🏠', color: '#8b5cf6' },
      { id: 'Transporte', icon: '🚗', color: '#38bdf8' },
      { id: 'Servicios', icon: '⚡', color: '#f59e0b' },
      { id: 'Ocio', icon: '🎮', color: '#ec4899' },
      { id: 'Salud', icon: '🩺', color: '#14b8a6' },
      { id: 'Compras', icon: '🛍️', color: '#a855f7' },
      { id: 'Educación', icon: '📚', color: '#6366f1' },
      { id: 'Otros', icon: '📦', color: '#64748b' },
    ],
    income: [
      { id: 'Salario', icon: '💼', color: '#10b981' },
      { id: 'Freelance', icon: '💻', color: '#34d399' },
      { id: 'Inversiones', icon: '📈', color: '#38bdf8' },
      { id: 'Bonos', icon: '🎁', color: '#818cf8' },
      { id: 'Otros', icon: '✨', color: '#94a3b8' },
    ],
  };

  const MONTH_NAMES_SHORT = [
    'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
    'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
  ];

  const MONTH_NAMES_FULL = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];

  // =========================================================================
  // 2. ESTADO DE LA APLICACIÓN Y REFERENCIAS AL DOM
  // =========================================================================
  let state = {
    transactions: [],
    budgets: {}, // { [category]: number }
    savingsGoal: 850,
    currency: 'USD',
    chartType: 'bar', // 'bar' | 'line'
  };

  let filters = {
    search: '',
    type: 'all',
    category: 'all',
  };

  let cashflowChartInstance = null;
  let categoryChartInstance = null;
  let pendingConfirmAction = null;

  // Referencias DOM
  const dom = {
    currencySelect: document.getElementById('currencySelect'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    loadDemoBtn: document.getElementById('loadDemoBtn'),
    clearDataBtn: document.getElementById('clearDataBtn'),
    newTransactionBtn: document.getElementById('newTransactionBtn'),
    mobileFabBtn: document.getElementById('mobileFabBtn'),
    quickAddFromListBtn: document.getElementById('quickAddFromListBtn'),
    emptyNewTxBtn: document.getElementById('emptyNewTxBtn'),

    // KPIs
    kpiBalance: document.getElementById('kpiBalance'),
    kpiBalanceMeta: document.getElementById('kpiBalanceMeta'),
    kpiIncome: document.getElementById('kpiIncome'),
    kpiIncomeMeta: document.getElementById('kpiIncomeMeta'),
    kpiExpense: document.getElementById('kpiExpense'),
    kpiExpenseMeta: document.getElementById('kpiExpenseMeta'),
    kpiSavingsValue: document.getElementById('kpiSavingsValue'),
    kpiSavingsPercent: document.getElementById('kpiSavingsPercent'),
    kpiSavingsProgressWrap: document.getElementById('kpiSavingsProgressWrap'),
    kpiSavingsProgressBar: document.getElementById('kpiSavingsProgressBar'),
    kpiSavingsMeta: document.getElementById('kpiSavingsMeta'),
    editSavingsGoalBtn: document.getElementById('editSavingsGoalBtn'),

    // Gráficos
    cashflowCanvas: document.getElementById('cashflowChart'),
    cashflowEmpty: document.getElementById('cashflowEmpty'),
    categoryCanvas: document.getElementById('categoryChart'),
    categoryEmpty: document.getElementById('categoryEmpty'),
    categoryLegendList: document.getElementById('categoryLegendList'),
    expenseTotalBadge: document.getElementById('expenseTotalBadge'),
    chartTypeButtons: document.querySelectorAll('[data-chart-type]'),

    // Presupuestos y Meta
    currentMonthLabel: document.getElementById('currentMonthLabel'),
    newBudgetBtn: document.getElementById('newBudgetBtn'),
    emptyAddBudgetBtn: document.getElementById('emptyAddBudgetBtn'),
    budgetsList: document.getElementById('budgetsList'),
    budgetsEmpty: document.getElementById('budgetsEmpty'),
    savingsBoxTarget: document.getElementById('savingsBoxTarget'),
    savingsBoxBar: document.getElementById('savingsBoxBar'),
    savingsBoxActual: document.getElementById('savingsBoxActual'),
    savingsBoxStatus: document.getElementById('savingsBoxStatus'),
    openSavingsModalBtn: document.getElementById('openSavingsModalBtn'),

    // Filtros e Historial
    transactionsCountLabel: document.getElementById('transactionsCountLabel'),
    searchInput: document.getElementById('searchInput'),
    filterType: document.getElementById('filterType'),
    filterCategory: document.getElementById('filterCategory'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    transactionsBody: document.getElementById('transactionsBody'),
    transactionsEmpty: document.getElementById('transactionsEmpty'),
    transactionsEmptyText: document.getElementById('transactionsEmptyText'),

    // Modal Transacción
    transactionModal: document.getElementById('transactionModal'),
    transactionForm: document.getElementById('transactionForm'),
    txModalTitle: document.getElementById('txModalTitle'),
    txId: document.getElementById('txId'),
    typeExpense: document.getElementById('typeExpense'),
    typeIncome: document.getElementById('typeIncome'),
    txTitle: document.getElementById('txTitle'),
    txAmount: document.getElementById('txAmount'),
    txDate: document.getElementById('txDate'),
    txCategory: document.getElementById('txCategory'),
    txCurrencyHint: document.getElementById('txCurrencyHint'),
    txTitleError: document.getElementById('txTitleError'),
    txAmountError: document.getElementById('txAmountError'),
    txDateError: document.getElementById('txDateError'),
    txCategoryError: document.getElementById('txCategoryError'),
    txSubmitBtn: document.getElementById('txSubmitBtn'),

    // Modal Presupuesto
    budgetModal: document.getElementById('budgetModal'),
    budgetForm: document.getElementById('budgetForm'),
    budgetCategory: document.getElementById('budgetCategory'),
    budgetLimit: document.getElementById('budgetLimit'),
    budgetCurrencyHint: document.getElementById('budgetCurrencyHint'),
    budgetCategoryError: document.getElementById('budgetCategoryError'),
    budgetLimitError: document.getElementById('budgetLimitError'),

    // Modal Meta de Ahorro
    savingsModal: document.getElementById('savingsModal'),
    savingsForm: document.getElementById('savingsForm'),
    savingsTargetInput: document.getElementById('savingsTargetInput'),
    savingsCurrencyHint: document.getElementById('savingsCurrencyHint'),
    savingsTargetError: document.getElementById('savingsTargetError'),

    // Modal Confirmación
    confirmModal: document.getElementById('confirmModal'),
    confirmModalTitle: document.getElementById('confirmModalTitle'),
    confirmModalMessage: document.getElementById('confirmModalMessage'),
    confirmActionBtn: document.getElementById('confirmActionBtn'),

    // Toasts
    toastContainer: document.getElementById('toastContainer'),
  };

  // =========================================================================
  // 3. UTILIDADES GENERALES Y FORMATEO
  // =========================================================================

  /** Genera un ID único robusto */
  function generateId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  }

  /** Devuelve fecha local YYYY-MM-DD */
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** Devuelve clave YYYY-MM del mes actual */
  function getCurrentMonthKey() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  /** Formatea un número según la moneda seleccionada */
  function formatCurrency(value, compact = false) {
    const cfg = CURRENCIES[state.currency] || CURRENCIES.USD;
    const options = {
      style: 'currency',
      currency: cfg.currency,
      minimumFractionDigits: compact ? 0 : cfg.decimals,
      maximumFractionDigits: compact ? 1 : cfg.decimals,
    };
    if (compact) {
      options.notation = 'compact';
    }
    try {
      return new Intl.NumberFormat(cfg.locale, options).format(value);
    } catch {
      return `${cfg.currency} ${Number(value).toFixed(cfg.decimals)}`;
    }
  }

  /** Formatea YYYY-MM-DD a lectura amigable (ej. 17 Dic 2026) */
  function formatDateDisplay(isoDate) {
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    return `${String(d).padStart(2, '0')} ${MONTH_NAMES_SHORT[m - 1]} ${y}`;
  }

  /** Normaliza texto para búsqueda sin acentos */
  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  /** Escapa HTML para evitar inyección XSS al renderizar */
  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  /** Obtiene metadatos (icono, color) de una categoría */
  function getCategoryMeta(categoryId, type) {
    const list = type ? CATEGORIES[type] || [] : [...CATEGORIES.expense, ...CATEGORIES.income];
    return (
      list.find((c) => c.id === categoryId) || {
        id: categoryId,
        icon: type === 'income' ? '💵' : '💳',
        color: '#64748b',
      }
    );
  }

  /** Convierte un monto entre dos monedas usando las tasas de cambio activas */
  function convertAmount(amount, fromCurrency, toCurrency) {
    if (fromCurrency === toCurrency) return Number(amount) || 0;
    const fromRate = exchangeRates[fromCurrency] || 1;
    const toRate = exchangeRates[toCurrency] || 1;
    const converted = (Number(amount) || 0) * (toRate / fromRate);
    // Conserva 6 decimales internos para evitar deriva al alternar monedas ida y vuelta
    return Math.round(converted * 1e6) / 1e6;
  }

  /** Redondea un monto a los decimales propios de la moneda activa (para inputs y CSV) */
  function roundForCurrency(amount, currency = state.currency) {
    const decimals = (CURRENCIES[currency] || CURRENCIES.USD).decimals;
    return Number((Number(amount) || 0).toFixed(decimals));
  }

  /** Actualiza tasas de cambio reales en segundo plano (sin mutar datos existentes) */
  async function fetchLiveExchangeRates() {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.result === 'success' && data.rates) {
        for (const code of Object.keys(CURRENCIES)) {
          const liveRate = Number(data.rates[code]);
          if (Number.isFinite(liveRate) && liveRate > 0) {
            exchangeRates[code] = liveRate;
          }
        }
      }
    } catch {
      // Sin conexión o bloqueado: se mantienen las tasas de referencia integradas
    }
  }

  /** Cambia la moneda y convierte todos los montos, presupuestos y meta de ahorro */
  function changeCurrency(nextCurrency) {
    if (!CURRENCIES[nextCurrency] || nextCurrency === state.currency) return;

    const prevCurrency = state.currency;

    state.transactions = state.transactions.map((tx) => ({
      ...tx,
      amount: convertAmount(tx.amount, prevCurrency, nextCurrency),
    }));

    const convertedBudgets = {};
    for (const [cat, limit] of Object.entries(state.budgets)) {
      convertedBudgets[cat] = convertAmount(limit, prevCurrency, nextCurrency);
    }
    state.budgets = convertedBudgets;

    if (state.savingsGoal > 0) {
      state.savingsGoal = convertAmount(state.savingsGoal, prevCurrency, nextCurrency);
    }

    state.currency = nextCurrency;
    saveState();
    renderAll();

    const unitRate = convertAmount(1, prevCurrency, nextCurrency);
    const rateDecimals = unitRate >= 100 ? 0 : unitRate >= 10 ? 2 : 4;
    showToast(
      `Moneda cambiada a ${nextCurrency} (1 ${prevCurrency} ≈ ${unitRate.toLocaleString('es-ES', {
        maximumFractionDigits: rateDecimals,
      })} ${nextCurrency}).`,
      'info'
    );
  }

  /** Muestra notificación flotante */
  function showToast(message, variant = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${variant}`;
    toast.innerHTML = `<span class="toast-dot" aria-hidden="true"></span><span>${escapeHtml(message)}</span>`;
    dom.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(8px)';
      toast.style.transition = 'all 220ms ease';
      setTimeout(() => toast.remove(), 240);
    }, 3200);
  }

  // =========================================================================
  // 4. DATOS DE EJEMPLO (MOCK DATA) Y PERSISTENCIA
  // =========================================================================

  /** Construye una fecha relativa (meses atrás, día fijo seguro) */
  function makeRelativeDate(monthsAgo, day) {
    const base = new Date();
    const target = new Date(base.getFullYear(), base.getMonth() - monthsAgo, 1);
    const maxDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    const clampedDay = Math.min(day, maxDay);
    const y = target.getFullYear();
    const m = String(target.getMonth() + 1).padStart(2, '0');
    const d = String(clampedDay).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  /** Genera un conjunto realista de movimientos iniciales en la moneda indicada */
  function createMockData(targetCurrency = 'USD') {
    const todayDay = new Date().getDate();

    const transactions = [
      // Mes actual (0 meses atrás)
      { id: generateId(), type: 'income', title: 'Salario Mensual Tech', amount: 3400, category: 'Salario', date: makeRelativeDate(0, 1) },
      { id: generateId(), type: 'income', title: 'Consultoría UI/UX', amount: 650, category: 'Freelance', date: makeRelativeDate(0, Math.min(todayDay, 12)) },
      { id: generateId(), type: 'expense', title: 'Renta Apartamento', amount: 1150, category: 'Vivienda', date: makeRelativeDate(0, 2) },
      { id: generateId(), type: 'expense', title: 'Supermercado Orgánico', amount: 245.5, category: 'Comida', date: makeRelativeDate(0, Math.min(todayDay, 5)) },
      { id: generateId(), type: 'expense', title: 'Internet Fibra & Energía', amount: 118.4, category: 'Servicios', date: makeRelativeDate(0, Math.min(todayDay, 7)) },
      { id: generateId(), type: 'expense', title: 'Gasolina y Movilidad', amount: 94.0, category: 'Transporte', date: makeRelativeDate(0, Math.min(todayDay, 9)) },
      { id: generateId(), type: 'expense', title: 'Suscripciones & Cine', amount: 68.9, category: 'Ocio', date: makeRelativeDate(0, Math.min(todayDay, 11)) },
      { id: generateId(), type: 'expense', title: 'Cena con amigos', amount: 86.2, category: 'Comida', date: makeRelativeDate(0, Math.min(todayDay, 14)) },
      { id: generateId(), type: 'expense', title: 'Farmacia y Seguro', amount: 75.0, category: 'Salud', date: makeRelativeDate(0, Math.min(todayDay, 15)) },

      // Hace 1 mes
      { id: generateId(), type: 'income', title: 'Salario Mensual Tech', amount: 3400, category: 'Salario', date: makeRelativeDate(1, 1) },
      { id: generateId(), type: 'income', title: 'Dividendos ETF S&P500', amount: 185, category: 'Inversiones', date: makeRelativeDate(1, 18) },
      { id: generateId(), type: 'expense', title: 'Renta Apartamento', amount: 1150, category: 'Vivienda', date: makeRelativeDate(1, 2) },
      { id: generateId(), type: 'expense', title: 'Mercado del mes', amount: 390, category: 'Comida', date: makeRelativeDate(1, 9) },
      { id: generateId(), type: 'expense', title: 'Servicios Públicos', amount: 132, category: 'Servicios', date: makeRelativeDate(1, 11) },
      { id: generateId(), type: 'expense', title: 'Transporte y Peajes', amount: 120, category: 'Transporte', date: makeRelativeDate(1, 16) },
      { id: generateId(), type: 'expense', title: 'Curso Arquitectura Web', amount: 149, category: 'Educación', date: makeRelativeDate(1, 21) },

      // Hace 2 meses
      { id: generateId(), type: 'income', title: 'Salario Mensual Tech', amount: 3250, category: 'Salario', date: makeRelativeDate(2, 1) },
      { id: generateId(), type: 'income', title: 'Landing Page Cliente', amount: 520, category: 'Freelance', date: makeRelativeDate(2, 14) },
      { id: generateId(), type: 'expense', title: 'Renta Apartamento', amount: 1150, category: 'Vivienda', date: makeRelativeDate(2, 2) },
      { id: generateId(), type: 'expense', title: 'Supermercado & Cafetería', amount: 340, category: 'Comida', date: makeRelativeDate(2, 10) },
      { id: generateId(), type: 'expense', title: 'Ropa y Accesorios', amount: 210, category: 'Compras', date: makeRelativeDate(2, 19) },
      { id: generateId(), type: 'expense', title: 'Concierto y Ocio', amount: 145, category: 'Ocio', date: makeRelativeDate(2, 24) },

      // Hace 3 meses
      { id: generateId(), type: 'income', title: 'Salario Mensual Tech', amount: 3250, category: 'Salario', date: makeRelativeDate(3, 1) },
      { id: generateId(), type: 'expense', title: 'Renta Apartamento', amount: 1150, category: 'Vivienda', date: makeRelativeDate(3, 2) },
      { id: generateId(), type: 'expense', title: 'Alimentación mensual', amount: 365, category: 'Comida', date: makeRelativeDate(3, 12) },
      { id: generateId(), type: 'expense', title: 'Servicios & Móvil', amount: 125, category: 'Servicios', date: makeRelativeDate(3, 15) },
      { id: generateId(), type: 'expense', title: 'Mantenimiento vehículo', amount: 280, category: 'Transporte', date: makeRelativeDate(3, 22) },

      // Hace 4 meses
      { id: generateId(), type: 'income', title: 'Salario Mensual Tech', amount: 3250, category: 'Salario', date: makeRelativeDate(4, 1) },
      { id: generateId(), type: 'income', title: 'Bono de Desempeño', amount: 450, category: 'Bonos', date: makeRelativeDate(4, 20) },
      { id: generateId(), type: 'expense', title: 'Renta Apartamento', amount: 1150, category: 'Vivienda', date: makeRelativeDate(4, 2) },
      { id: generateId(), type: 'expense', title: 'Mercado y Restaurantes', amount: 410, category: 'Comida', date: makeRelativeDate(4, 14) },
      { id: generateId(), type: 'expense', title: 'Escapada fin de semana', amount: 320, category: 'Ocio', date: makeRelativeDate(4, 25) },
    ];

    const budgets = {
      Comida: 420,
      Transporte: 150,
      Servicios: 140,
      Ocio: 120,
    };

    const convert = (val) => convertAmount(val, 'USD', targetCurrency);

    return {
      transactions: transactions.map((tx) => ({
        ...tx,
        amount: convert(tx.amount),
      })),
      budgets: Object.fromEntries(
        Object.entries(budgets).map(([cat, limit]) => [cat, convert(limit)])
      ),
      savingsGoal: convert(1200),
    };
  }

  /** Guarda estado en localStorage */
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('No se pudo guardar en localStorage:', err);
    }
  }

  /** Carga estado inicial o siembra mock data la primera vez */
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) {
        const mock = createMockData();
        state = {
          ...state,
          ...mock,
        };
        saveState();
        return;
      }

      const parsed = JSON.parse(raw);
      state = {
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        budgets: parsed.budgets && typeof parsed.budgets === 'object' ? parsed.budgets : {},
        savingsGoal: typeof parsed.savingsGoal === 'number' && parsed.savingsGoal >= 0 ? parsed.savingsGoal : 0,
        currency: CURRENCIES[parsed.currency] ? parsed.currency : 'USD',
        chartType: parsed.chartType === 'line' ? 'line' : 'bar',
      };
    } catch (err) {
      console.warn('Error leyendo localStorage, cargando datos por defecto:', err);
      const mock = createMockData();
      state = { ...state, ...mock };
      saveState();
    }
  }

  // =========================================================================
  // 5. CÁLCULOS FINANCIEROS Y FILTRADO
  // =========================================================================

  /** Calcula totales globales y del mes en curso */
  function computeMetrics() {
    const currentMonth = getCurrentMonthKey();

    let totalIncome = 0;
    let totalExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;
    let monthIncome = 0;
    let monthExpense = 0;

    const expenseByCategory = {};
    const currentMonthExpenseByCategory = {};
    const monthlySeries = {}; // { 'YYYY-MM': { income, expense } }

    for (const tx of state.transactions) {
      const amount = Number(tx.amount) || 0;
      const monthKey = (tx.date || '').slice(0, 7);

      if (monthKey) {
        if (!monthlySeries[monthKey]) {
          monthlySeries[monthKey] = { income: 0, expense: 0 };
        }
        if (tx.type === 'income') {
          monthlySeries[monthKey].income += amount;
        } else {
          monthlySeries[monthKey].expense += amount;
        }
      }

      if (tx.type === 'income') {
        totalIncome += amount;
        incomeCount += 1;
        if (monthKey === currentMonth) monthIncome += amount;
      } else {
        totalExpense += amount;
        expenseCount += 1;
        expenseByCategory[tx.category] = (expenseByCategory[tx.category] || 0) + amount;
        if (monthKey === currentMonth) {
          monthExpense += amount;
          currentMonthExpenseByCategory[tx.category] =
            (currentMonthExpenseByCategory[tx.category] || 0) + amount;
        }
      }
    }

    const balance = totalIncome - totalExpense;
    const monthNet = monthIncome - monthExpense;

    return {
      totalIncome,
      totalExpense,
      balance,
      incomeCount,
      expenseCount,
      monthIncome,
      monthExpense,
      monthNet,
      expenseByCategory,
      currentMonthExpenseByCategory,
      monthlySeries,
    };
  }

  /** Devuelve transacciones filtradas y ordenadas por fecha descendente */
  function getFilteredTransactions() {
    const query = normalizeText(filters.search.trim());

    return [...state.transactions]
      .filter((tx) => {
        if (filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.category !== 'all' && tx.category !== filters.category) return false;
        if (query) {
          const haystack = normalizeText(`${tx.title} ${tx.category}`);
          if (!haystack.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return String(b.id).localeCompare(String(a.id));
      });
  }

  // =========================================================================
  // 6. RENDERIZADO DE UI (KPIs, GRÁFICOS, PRESUPUESTOS, TABLA)
  // =========================================================================

  function renderAll() {
    const metrics = computeMetrics();
    renderCurrencySync();
    renderKPIs(metrics);
    renderCharts(metrics);
    renderBudgetsAndSavings(metrics);
    renderCategoryFilterOptions();
    renderTransactionsTable();
  }

  function renderCurrencySync() {
    dom.currencySelect.value = state.currency;
    dom.txCurrencyHint.textContent = state.currency;
    dom.budgetCurrencyHint.textContent = state.currency;
    dom.savingsCurrencyHint.textContent = state.currency;
  }

  function renderKPIs(metrics) {
    // Balance
    dom.kpiBalance.textContent = formatCurrency(metrics.balance);
    dom.kpiBalance.classList.toggle('text-coral', metrics.balance < 0);
    const monthSign = metrics.monthNet >= 0 ? '+' : '';
    dom.kpiBalanceMeta.textContent = `Este mes: ${monthSign}${formatCurrency(metrics.monthNet)}`;

    // Ingresos
    dom.kpiIncome.textContent = formatCurrency(metrics.totalIncome);
    dom.kpiIncomeMeta.textContent = `${metrics.incomeCount} ${
      metrics.incomeCount === 1 ? 'registro de ingreso' : 'registros de ingreso'
    }`;

    // Gastos
    dom.kpiExpense.textContent = formatCurrency(metrics.totalExpense);
    const ratio = metrics.totalIncome > 0
      ? Math.round((metrics.totalExpense / metrics.totalIncome) * 100)
      : 0;
    dom.kpiExpenseMeta.textContent = `${metrics.expenseCount} ${
      metrics.expenseCount === 1 ? 'gasto' : 'gastos'
    } · ${ratio}% de tus ingresos`;

    // Meta de ahorro mensual
    const savedThisMonth = Math.max(0, metrics.monthNet);
    const goal = state.savingsGoal;
    const pct = goal > 0 ? Math.round((savedThisMonth / goal) * 100) : 0;
    const clampedPct = Math.min(100, Math.max(0, pct));

    dom.kpiSavingsValue.textContent = formatCurrency(savedThisMonth);
    dom.kpiSavingsPercent.textContent = `${pct}%`;
    dom.kpiSavingsProgressBar.style.width = `${clampedPct}%`;
    dom.kpiSavingsProgressWrap.setAttribute('aria-valuenow', String(clampedPct));
    dom.kpiSavingsMeta.textContent = goal > 0
      ? `Objetivo: ${formatCurrency(goal)} este mes`
      : 'Sin meta definida para este mes';
  }

  /** Renderiza o actualiza ambos gráficos con Chart.js */
  function renderCharts(metrics) {
    // Sincronizar botones Barras/Líneas
    dom.chartTypeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.chartType === state.chartType);
    });

    if (typeof Chart === 'undefined') {
      dom.cashflowEmpty.classList.remove('hidden');
      dom.cashflowEmpty.innerHTML = '<p>Chart.js no pudo cargarse (verifica tu conexión a internet).</p>';
      dom.categoryEmpty.classList.remove('hidden');
      dom.categoryEmpty.innerHTML = '<p>Chart.js no pudo cargarse.</p>';
      return;
    }

    renderCashflowChart(metrics);
    renderCategoryChart(metrics);
  }

  function renderCashflowChart(metrics) {
    const monthKeys = Object.keys(metrics.monthlySeries).sort().slice(-8);

    if (monthKeys.length === 0) {
      dom.cashflowEmpty.classList.remove('hidden');
      dom.cashflowCanvas.classList.add('hidden');
      if (cashflowChartInstance) {
        cashflowChartInstance.destroy();
        cashflowChartInstance = null;
      }
      return;
    }

    dom.cashflowEmpty.classList.add('hidden');
    dom.cashflowCanvas.classList.remove('hidden');

    const labels = monthKeys.map((key) => {
      const [y, m] = key.split('-').map(Number);
      return `${MONTH_NAMES_SHORT[m - 1]} ${String(y).slice(-2)}`;
    });

    const incomes = monthKeys.map((k) => metrics.monthlySeries[k].income);
    const expenses = monthKeys.map((k) => metrics.monthlySeries[k].expense);

    if (cashflowChartInstance) {
      cashflowChartInstance.destroy();
    }

    const isLine = state.chartType === 'line';
    const ctx = dom.cashflowCanvas.getContext('2d');

    cashflowChartInstance = new Chart(ctx, {
      type: state.chartType,
      data: {
        labels,
        datasets: [
          {
            label: 'Ingresos',
            data: incomes,
            backgroundColor: isLine ? 'rgba(16, 185, 129, 0.16)' : 'rgba(16, 185, 129, 0.85)',
            borderColor: '#34d399',
            borderWidth: isLine ? 2.5 : 0,
            borderRadius: isLine ? 0 : 8,
            tension: 0.35,
            fill: isLine,
            pointBackgroundColor: '#34d399',
            pointRadius: isLine ? 4 : 0,
            pointHoverRadius: 6,
            maxBarThickness: 32,
          },
          {
            label: 'Gastos',
            data: expenses,
            backgroundColor: isLine ? 'rgba(244, 63, 94, 0.14)' : 'rgba(244, 63, 94, 0.85)',
            borderColor: '#fb7185',
            borderWidth: isLine ? 2.5 : 0,
            borderRadius: isLine ? 0 : 8,
            tension: 0.35,
            fill: isLine,
            pointBackgroundColor: '#fb7185',
            pointRadius: isLine ? 4 : 0,
            pointHoverRadius: 6,
            maxBarThickness: 32,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: '#cbd5e1',
              usePointStyle: true,
              pointStyle: 'circle',
              boxWidth: 8,
              font: { family: 'Inter, sans-serif', size: 12, weight: '600' },
            },
          },
          tooltip: {
            backgroundColor: 'rgba(9, 14, 28, 0.95)',
            titleColor: '#f8fafc',
            bodyColor: '#cbd5e1',
            borderColor: 'rgba(255, 255, 255, 0.12)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              label: (ctxItem) => ` ${ctxItem.dataset.label}: ${formatCurrency(ctxItem.parsed.y)}`,
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#94a3b8', font: { family: 'Inter, sans-serif', size: 12 } },
          },
          y: {
            beginAtZero: true,
            grid: { color: 'rgba(255, 255, 255, 0.06)' },
            ticks: {
              color: '#94a3b8',
              font: { family: 'Inter, sans-serif', size: 11 },
              callback: (val) => formatCurrency(val, true),
            },
          },
        },
      },
    });
  }

  function renderCategoryChart(metrics) {
    const entries = Object.entries(metrics.expenseByCategory).sort((a, b) => b[1] - a[1]);
    dom.expenseTotalBadge.textContent = `${entries.length} ${
      entries.length === 1 ? 'categoría' : 'categorías'
    }`;

    if (entries.length === 0) {
      dom.categoryEmpty.classList.remove('hidden');
      dom.categoryCanvas.classList.add('hidden');
      dom.categoryLegendList.innerHTML = '';
      if (categoryChartInstance) {
        categoryChartInstance.destroy();
        categoryChartInstance = null;
      }
      return;
    }

    dom.categoryEmpty.classList.add('hidden');
    dom.categoryCanvas.classList.remove('hidden');

    const labels = entries.map(([cat]) => cat);
    const values = entries.map(([, val]) => val);
    const colors = entries.map(([cat]) => getCategoryMeta(cat, 'expense').color);
    const total = values.reduce((acc, v) => acc + v, 0);

    if (categoryChartInstance) {
      categoryChartInstance.destroy();
    }

    const ctx = dom.categoryCanvas.getContext('2d');
    categoryChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [
          {
            data: values,
            backgroundColor: colors,
            borderColor: 'rgba(11, 17, 33, 0.9)',
            borderWidth: 3,
            hoverOffset: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(9, 14, 28, 0.95)',
            titleColor: '#f8fafc',
            bodyColor: '#cbd5e1',
            borderColor: 'rgba(255, 255, 255, 0.12)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
            callbacks: {
              label: (ctxItem) => {
                const val = ctxItem.parsed;
                const pct = total > 0 ? ((val / total) * 100).toFixed(1) : '0.0';
                return ` ${formatCurrency(val)} (${pct}%)`;
              },
            },
          },
        },
      },
    });

    // Leyenda personalizada con porcentajes claros
    dom.categoryLegendList.innerHTML = entries
      .map(([cat, val], idx) => {
        const pct = total > 0 ? Math.round((val / total) * 100) : 0;
        return `
          <li class="legend-item">
            <span class="legend-left">
              <span class="legend-dot" style="background:${colors[idx]}"></span>
              <span class="legend-name">${escapeHtml(cat)}</span>
            </span>
            <span class="legend-pct">${pct}%</span>
          </li>
        `;
      })
      .join('');
  }

  /** Renderiza Meta de Ahorro y Presupuestos por categoría del mes en curso */
  function renderBudgetsAndSavings(metrics) {
    const now = new Date();
    dom.currentMonthLabel.textContent = `Límites para ${MONTH_NAMES_FULL[now.getMonth()]} ${now.getFullYear()}`;

    // Meta de ahorro mensual (panel lateral)
    const goal = state.savingsGoal;
    const actualSaved = metrics.monthNet;
    const positiveSaved = Math.max(0, actualSaved);
    const pct = goal > 0 ? Math.round((positiveSaved / goal) * 100) : 0;
    const barPct = Math.min(100, Math.max(0, pct));

    dom.savingsBoxTarget.textContent = goal > 0 ? formatCurrency(goal) : 'Sin definir';
    dom.savingsBoxBar.style.width = `${barPct}%`;
    dom.savingsBoxActual.textContent = `Ahorrado este mes: ${formatCurrency(actualSaved)}`;

    dom.savingsBoxStatus.className = 'status-pill';
    if (goal <= 0) {
      dom.savingsBoxStatus.textContent = 'Configurar';
    } else if (actualSaved >= goal) {
      dom.savingsBoxStatus.textContent = '¡Meta lograda!';
      dom.savingsBoxStatus.classList.add('achieved');
    } else if (actualSaved < 0) {
      dom.savingsBoxStatus.textContent = 'Balance negativo';
      dom.savingsBoxStatus.classList.add('warning');
    } else {
      dom.savingsBoxStatus.textContent = `${pct}% completado`;
    }

    // Presupuestos por categoría
    const budgetEntries = Object.entries(state.budgets);
    if (budgetEntries.length === 0) {
      dom.budgetsList.innerHTML = '';
      dom.budgetsEmpty.classList.remove('hidden');
      return;
    }

    dom.budgetsEmpty.classList.add('hidden');

    dom.budgetsList.innerHTML = budgetEntries
      .map(([cat, limit]) => {
        const spent = metrics.currentMonthExpenseByCategory[cat] || 0;
        const usedPct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        const clampedPct = Math.min(100, Math.max(0, usedPct));
        const meta = getCategoryMeta(cat, 'expense');

        let barClass = 'progress-emerald';
        if (usedPct >= 100) {
          barClass = 'progress-coral';
        } else if (usedPct >= 80) {
          barClass = 'progress-amber';
        }

        const remaining = limit - spent;
        const statusText =
          remaining >= 0
            ? `Disponible: ${formatCurrency(remaining)}`
            : `Excedido por ${formatCurrency(Math.abs(remaining))}`;

        return `
          <div class="budget-item">
            <div class="budget-top">
              <span class="budget-cat">
                <span aria-hidden="true">${meta.icon}</span>
                <span>${escapeHtml(cat)}</span>
              </span>
              <div class="budget-actions">
                <button type="button" class="action-icon-btn" data-edit-budget="${escapeHtml(cat)}" title="Editar límite de ${escapeHtml(cat)}" aria-label="Editar límite de ${escapeHtml(cat)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
                <button type="button" class="action-icon-btn delete" data-delete-budget="${escapeHtml(cat)}" title="Eliminar presupuesto de ${escapeHtml(cat)}" aria-label="Eliminar presupuesto de ${escapeHtml(cat)}">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                  </svg>
                </button>
              </div>
            </div>
            <div class="progress-track progress-track-sm">
              <div class="progress-fill ${barClass}" style="width: ${clampedPct}%"></div>
            </div>
            <div class="budget-amounts">
              <span>${formatCurrency(spent)} / ${formatCurrency(limit)} (${usedPct}%)</span>
              <span class="${remaining < 0 ? 'budget-warning-text' : ''}">${statusText}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  /** Actualiza las opciones del filtro de categorías dinámicamente */
  function renderCategoryFilterOptions() {
    const usedCategories = new Set();
    for (const c of CATEGORIES.expense) usedCategories.add(c.id);
    for (const c of CATEGORIES.income) usedCategories.add(c.id);
    for (const tx of state.transactions) usedCategories.add(tx.category);

    const previousVal = filters.category;
    const sorted = Array.from(usedCategories).sort((a, b) => a.localeCompare(b, 'es'));

    dom.filterCategory.innerHTML = '<option value="all">Todas las categorías</option>';
    for (const cat of sorted) {
      const opt = document.createElement('option');
      opt.value = cat;
      opt.textContent = cat;
      dom.filterCategory.appendChild(opt);
    }

    dom.filterCategory.value = usedCategories.has(previousVal) ? previousVal : 'all';
    filters.category = dom.filterCategory.value;
  }

  /** Renderiza la tabla de historial con filtros aplicados */
  function renderTransactionsTable() {
    const list = getFilteredTransactions();
    const hasActiveFilters =
      filters.search.trim() !== '' || filters.type !== 'all' || filters.category !== 'all';

    dom.resetFiltersBtn.classList.toggle('hidden', !hasActiveFilters);
    dom.transactionsCountLabel.textContent = `Mostrando ${list.length} de ${state.transactions.length} movimientos`;

    const tableWrapper = dom.transactionsBody.closest('.table-wrapper');

    if (list.length === 0) {
      dom.transactionsBody.innerHTML = '';
      if (tableWrapper) tableWrapper.classList.add('hidden');
      dom.transactionsEmpty.classList.remove('hidden');
      dom.transactionsEmptyText.textContent = hasActiveFilters
        ? 'No hay movimientos que coincidan con tu búsqueda o filtros actuales.'
        : 'Agrega un ingreso o gasto para comenzar a ver tu historial financiero.';
      return;
    }

    if (tableWrapper) tableWrapper.classList.remove('hidden');
    dom.transactionsEmpty.classList.add('hidden');

    dom.transactionsBody.innerHTML = list
      .map((tx) => {
        const isIncome = tx.type === 'income';
        const meta = getCategoryMeta(tx.category, tx.type);
        const sign = isIncome ? '+' : '-';
        const amountClass = isIncome ? 'text-emerald' : 'text-coral';

        return `
          <tr>
            <td>
              <div class="tx-title-cell">
                <div class="tx-icon-box ${isIncome ? 'tx-icon-income' : 'tx-icon-expense'}" aria-hidden="true">
                  ${meta.icon}
                </div>
                <div>
                  <span class="tx-name">${escapeHtml(tx.title)}</span>
                  <span class="tx-type-sub">${isIncome ? 'Ingreso' : 'Gasto'}</span>
                </div>
              </div>
            </td>
            <td>
              <span class="category-badge">${meta.icon} ${escapeHtml(tx.category)}</span>
            </td>
            <td class="tx-date">${formatDateDisplay(tx.date)}</td>
            <td class="text-right tx-amount ${amountClass}">
              ${sign}${formatCurrency(tx.amount)}
            </td>
            <td class="text-right">
              <div class="action-btns">
                <button type="button" class="action-icon-btn" data-edit-tx="${escapeHtml(tx.id)}" title="Editar transacción" aria-label="Editar ${escapeHtml(tx.title)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
                <button type="button" class="action-icon-btn delete" data-delete-tx="${escapeHtml(tx.id)}" title="Eliminar transacción" aria-label="Eliminar ${escapeHtml(tx.title)}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // =========================================================================
  // 7. GESTIÓN DE MODALES Y VALIDACIONES DE FORMULARIO
  // =========================================================================

  function openModal(modalEl) {
    modalEl.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeModal(modalEl) {
    modalEl.hidden = true;
    const anyOpen = Array.from(document.querySelectorAll('.modal-backdrop')).some((m) => !m.hidden);
    if (!anyOpen) {
      document.body.style.overflow = '';
    }
  }

  function clearFormErrors(formEl) {
    formEl.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
    formEl.querySelectorAll('.input-error').forEach((el) => {
      el.classList.remove('input-error');
    });
  }

  function setFieldError(inputEl, errorEl, message) {
    inputEl.classList.add('input-error');
    errorEl.textContent = message;
  }

  /** Puebla select de categorías según el tipo (income/expense) */
  function populateTxCategories(type, selectedCategory = '') {
    const list = CATEGORIES[type] || CATEGORIES.expense;
    dom.txCategory.innerHTML = '';
    for (const item of list) {
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = `${item.icon} ${item.id}`;
      dom.txCategory.appendChild(opt);
    }

    if (selectedCategory && list.some((c) => c.id === selectedCategory)) {
      dom.txCategory.value = selectedCategory;
    }
  }

  /** Abre modal para crear o editar transacción */
  function openTransactionModal(tx = null) {
    clearFormErrors(dom.transactionForm);

    if (tx) {
      dom.txModalTitle.textContent = 'Editar Transacción';
      dom.txSubmitBtn.textContent = 'Guardar Cambios';
      dom.txId.value = tx.id;
      dom.typeIncome.checked = tx.type === 'income';
      dom.typeExpense.checked = tx.type !== 'income';
      dom.txTitle.value = tx.title;
      dom.txAmount.value = roundForCurrency(tx.amount);
      dom.txDate.value = tx.date;
      populateTxCategories(tx.type, tx.category);
    } else {
      dom.txModalTitle.textContent = 'Nueva Transacción';
      dom.txSubmitBtn.textContent = 'Guardar Transacción';
      dom.txId.value = '';
      dom.typeExpense.checked = true;
      dom.typeIncome.checked = false;
      dom.txTitle.value = '';
      dom.txAmount.value = '';
      dom.txDate.value = getTodayISO();
      populateTxCategories('expense');
    }

    openModal(dom.transactionModal);
    setTimeout(() => dom.txTitle.focus(), 60);
  }

  function handleTransactionSubmit(e) {
    e.preventDefault();
    clearFormErrors(dom.transactionForm);

    const type = dom.typeIncome.checked ? 'income' : 'expense';
    const title = dom.txTitle.value.trim();
    const rawAmount = dom.txAmount.value.trim();
    const amount = Number(rawAmount);
    const date = dom.txDate.value;
    const category = dom.txCategory.value;

    let valid = true;

    if (!title || title.length < 2) {
      setFieldError(dom.txTitle, dom.txTitleError, 'Ingresa una descripción de al menos 2 caracteres.');
      valid = false;
    }

    if (!rawAmount || Number.isNaN(amount) || !Number.isFinite(amount) || amount <= 0) {
      setFieldError(dom.txAmount, dom.txAmountError, 'El monto debe ser un número mayor a 0.');
      valid = false;
    }

    if (!date) {
      setFieldError(dom.txDate, dom.txDateError, 'Selecciona una fecha válida.');
      valid = false;
    }

    if (!category) {
      setFieldError(dom.txCategory, dom.txCategoryError, 'Selecciona una categoría.');
      valid = false;
    }

    if (!valid) return;

    const editingId = dom.txId.value;
    if (editingId) {
      const idx = state.transactions.findIndex((t) => t.id === editingId);
      if (idx !== -1) {
        state.transactions[idx] = { id: editingId, type, title, amount, category, date };
        showToast('Transacción actualizada correctamente.', 'info');
      }
    } else {
      state.transactions.push({
        id: generateId(),
        type,
        title,
        amount,
        category,
        date,
      });
      showToast(
        type === 'income' ? 'Ingreso registrado con éxito.' : 'Gasto registrado con éxito.',
        'success'
      );
    }

    saveState();
    closeModal(dom.transactionModal);
    renderAll();
  }

  /** Abre modal para crear o editar un presupuesto mensual por categoría */
  function openBudgetModal(categoryToEdit = '') {
    clearFormErrors(dom.budgetForm);

    dom.budgetCategory.innerHTML = '';
    for (const cat of CATEGORIES.expense) {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = `${cat.icon} ${cat.id}`;
      dom.budgetCategory.appendChild(opt);
    }

    if (categoryToEdit) {
      dom.budgetCategory.value = categoryToEdit;
      dom.budgetLimit.value = state.budgets[categoryToEdit]
        ? roundForCurrency(state.budgets[categoryToEdit])
        : '';
    } else {
      // Seleccionar primera categoría sin presupuesto si existe
      const unused = CATEGORIES.expense.find((c) => state.budgets[c.id] === undefined);
      if (unused) dom.budgetCategory.value = unused.id;
      const existingLimit = state.budgets[dom.budgetCategory.value];
      dom.budgetLimit.value = existingLimit ? roundForCurrency(existingLimit) : '';
    }

    openModal(dom.budgetModal);
    setTimeout(() => dom.budgetLimit.focus(), 60);
  }

  function handleBudgetSubmit(e) {
    e.preventDefault();
    clearFormErrors(dom.budgetForm);

    const category = dom.budgetCategory.value;
    const rawLimit = dom.budgetLimit.value.trim();
    const limit = Number(rawLimit);

    let valid = true;
    if (!category) {
      setFieldError(dom.budgetCategory, dom.budgetCategoryError, 'Selecciona una categoría.');
      valid = false;
    }
    if (!rawLimit || Number.isNaN(limit) || !Number.isFinite(limit) || limit <= 0) {
      setFieldError(dom.budgetLimit, dom.budgetLimitError, 'El límite debe ser mayor a 0.');
      valid = false;
    }

    if (!valid) return;

    state.budgets[category] = limit;
    saveState();
    closeModal(dom.budgetModal);
    renderAll();
    showToast(`Presupuesto para ${category} guardado.`, 'success');
  }

  /** Abre modal para editar la meta de ahorro mensual */
  function openSavingsModal() {
    clearFormErrors(dom.savingsForm);
    dom.savingsTargetInput.value =
      state.savingsGoal > 0 ? roundForCurrency(state.savingsGoal) : '';
    openModal(dom.savingsModal);
    setTimeout(() => dom.savingsTargetInput.focus(), 60);
  }

  function handleSavingsSubmit(e) {
    e.preventDefault();
    clearFormErrors(dom.savingsForm);

    const rawVal = dom.savingsTargetInput.value.trim();
    const target = Number(rawVal);

    if (!rawVal || Number.isNaN(target) || !Number.isFinite(target) || target <= 0) {
      setFieldError(
        dom.savingsTargetInput,
        dom.savingsTargetError,
        'Ingresa un monto objetivo mayor a 0.'
      );
      return;
    }

    state.savingsGoal = target;
    saveState();
    closeModal(dom.savingsModal);
    renderAll();
    showToast('Meta de ahorro mensual actualizada.', 'success');
  }

  /** Abre modal de confirmación reutilizable */
  function openConfirmModal({ title, message, confirmLabel = 'Confirmar', onConfirm }) {
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.confirmActionBtn.textContent = confirmLabel;
    pendingConfirmAction = onConfirm;
    openModal(dom.confirmModal);
  }

  // =========================================================================
  // 8. UTILIDADES EXTRA: EXPORTAR CSV, LIMPIAR DATOS, RESTAURAR DEMO
  // =========================================================================

  function exportTransactionsToCSV() {
    if (state.transactions.length === 0) {
      showToast('No hay transacciones para exportar.', 'info');
      return;
    }

    const headers = ['Fecha', 'Tipo', 'Categoría', 'Descripción', 'Monto', 'Moneda'];
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));

    const escapeCsvCell = (val) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };

    const rows = sorted.map((tx) => [
      tx.date,
      tx.type === 'income' ? 'Ingreso' : 'Gasto',
      tx.category,
      tx.title,
      roundForCurrency(tx.amount),
      state.currency,
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `finpulse-transacciones-${getTodayISO()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Exportadas ${sorted.length} transacciones a CSV.`, 'success');
  }

  function clearAllData() {
    openConfirmModal({
      title: 'Limpiar todos los datos',
      message:
        '¿Estás seguro de eliminar todas las transacciones, presupuestos y tu meta de ahorro guardados en este navegador? Esta acción no se puede deshacer.',
      confirmLabel: 'Sí, limpiar todo',
      onConfirm: () => {
        state.transactions = [];
        state.budgets = {};
        state.savingsGoal = 0;
        saveState();
        renderAll();
        showToast('Todos los datos han sido eliminados.', 'danger');
      },
    });
  }

  function restoreDemoData() {
    const applyDemo = () => {
      const mock = createMockData(state.currency);
      state.transactions = mock.transactions;
      state.budgets = mock.budgets;
      state.savingsGoal = mock.savingsGoal;
      saveState();
      renderAll();
      showToast('Datos de demostración cargados.', 'info');
    };

    if (state.transactions.length === 0) {
      applyDemo();
      return;
    }

    openConfirmModal({
      title: 'Cargar datos de ejemplo',
      message:
        'Esto reemplazará tus movimientos y presupuestos actuales por los datos de demostración iniciales. ¿Deseas continuar?',
      confirmLabel: 'Cargar demo',
      onConfirm: applyDemo,
    });
  }

  // =========================================================================
  // 9. EVENT LISTENERS E INICIALIZACIÓN
  // =========================================================================

  function bindEvents() {
    // Selector de moneda con conversión automática de montos
    dom.currencySelect.addEventListener('change', (e) => {
      changeCurrency(e.target.value);
    });

    // Acciones del header y botones para nueva transacción
    dom.exportCsvBtn.addEventListener('click', exportTransactionsToCSV);
    dom.loadDemoBtn.addEventListener('click', restoreDemoData);
    dom.clearDataBtn.addEventListener('click', clearAllData);

    [
      dom.newTransactionBtn,
      dom.mobileFabBtn,
      dom.quickAddFromListBtn,
      dom.emptyNewTxBtn,
    ].forEach((btn) => {
      btn.addEventListener('click', () => openTransactionModal());
    });

    // Meta de ahorro y presupuestos
    dom.editSavingsGoalBtn.addEventListener('click', openSavingsModal);
    dom.openSavingsModalBtn.addEventListener('click', openSavingsModal);
    dom.newBudgetBtn.addEventListener('click', () => openBudgetModal());
    dom.emptyAddBudgetBtn.addEventListener('click', () => openBudgetModal());

    // Cambio de tipo de gráfico (Barras / Líneas)
    dom.chartTypeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextType = btn.dataset.chartType;
        if (nextType && nextType !== state.chartType) {
          state.chartType = nextType;
          saveState();
          renderCharts(computeMetrics());
        }
      });
    });

    // Cambio de tipo en formulario de transacción -> actualiza categorías
    [dom.typeExpense, dom.typeIncome].forEach((radio) => {
      radio.addEventListener('change', () => {
        const selectedType = dom.typeIncome.checked ? 'income' : 'expense';
        populateTxCategories(selectedType);
      });
    });

    // Envío de formularios
    dom.transactionForm.addEventListener('submit', handleTransactionSubmit);
    dom.budgetForm.addEventListener('submit', handleBudgetSubmit);
    dom.savingsForm.addEventListener('submit', handleSavingsSubmit);

    // Filtros de historial
    dom.searchInput.addEventListener('input', (e) => {
      filters.search = e.target.value;
      renderTransactionsTable();
    });

    dom.filterType.addEventListener('change', (e) => {
      filters.type = e.target.value;
      renderTransactionsTable();
    });

    dom.filterCategory.addEventListener('change', (e) => {
      filters.category = e.target.value;
      renderTransactionsTable();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      filters = { search: '', type: 'all', category: 'all' };
      dom.searchInput.value = '';
      dom.filterType.value = 'all';
      dom.filterCategory.value = 'all';
      renderTransactionsTable();
    });

    // Delegación de eventos en tabla de transacciones (Editar / Eliminar)
    dom.transactionsBody.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-tx]');
      if (editBtn) {
        const id = editBtn.getAttribute('data-edit-tx');
        const tx = state.transactions.find((t) => t.id === id);
        if (tx) openTransactionModal(tx);
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-tx]');
      if (deleteBtn) {
        const id = deleteBtn.getAttribute('data-delete-tx');
        const tx = state.transactions.find((t) => t.id === id);
        if (!tx) return;

        openConfirmModal({
          title: 'Eliminar transacción',
          message: `¿Deseas eliminar "${tx.title}" (${formatCurrency(tx.amount)})?`,
          confirmLabel: 'Eliminar',
          onConfirm: () => {
            state.transactions = state.transactions.filter((t) => t.id !== id);
            saveState();
            renderAll();
            showToast('Transacción eliminada.', 'danger');
          },
        });
      }
    });

    // Delegación de eventos en presupuestos (Editar / Eliminar)
    dom.budgetsList.addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-budget]');
      if (editBtn) {
        const cat = editBtn.getAttribute('data-edit-budget');
        openBudgetModal(cat);
        return;
      }

      const deleteBtn = e.target.closest('[data-delete-budget]');
      if (deleteBtn) {
        const cat = deleteBtn.getAttribute('data-delete-budget');
        delete state.budgets[cat];
        saveState();
        renderAll();
        showToast(`Presupuesto de ${cat} eliminado.`, 'info');
      }
    });

    // Confirmación modal
    dom.confirmActionBtn.addEventListener('click', () => {
      const action = pendingConfirmAction;
      pendingConfirmAction = null;
      closeModal(dom.confirmModal);
      if (typeof action === 'function') action();
    });

    // Cierre de modales por botones data-close-modal, clic fuera o tecla Escape
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.getAttribute('data-close-modal');
        const modalEl = document.getElementById(targetId);
        if (modalEl) closeModal(modalEl);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          closeModal(backdrop);
        }
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-backdrop').forEach((modalEl) => {
          if (!modalEl.hidden) closeModal(modalEl);
        });
      }
    });
  }

  function init() {
    loadState();
    bindEvents();
    renderAll();
    fetchLiveExchangeRates();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
