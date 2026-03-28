/* ============================================
   CONSTANTS & CONFIG
   ============================================ */

const CONFIG = {
  API_URL: '/trains',
  REFRESH_INTERVAL: 30000, // 30 secondes
  COUNTDOWN_INTERVAL: 1000, // 1 seconde
  ANIMATION_DURATION: 300,
};

const DOM = {
  trainCard: null,
  cardContent: null,
  skeletonLoader: null,
  errorState: null,
  direction: null,
  badge: null,
  time: null,
  countdown: null,
  platform: null,
  delay: null,
  delayIcon: null,
  next: null,
  toggleBtn: null,
  refreshBtn: null,
  updateInfo: null,
};

const STATE = {
  currentDirection: 'bordeaux',
  isLoading: false,
  lastFetchTime: null,
  trains: {
    current: null,
    next: null,
  },
};

/* ============================================
   INITIALIZATION
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  initializeDOM();
  initializeEventListeners();
  fetchTrains();
  startAutoRefresh();
});

function initializeDOM() {
  DOM.trainCard = document.getElementById('trainCard');
  DOM.cardContent = document.getElementById('cardContent');
  DOM.skeletonLoader = document.getElementById('skeletonLoader');
  DOM.errorState = document.getElementById('errorState');
  DOM.direction = document.getElementById('direction');
  DOM.badge = document.getElementById('statusBadge');
  DOM.time = document.getElementById('time');
  DOM.countdown = document.getElementById('countdown');
  DOM.platform = document.getElementById('platform');
  DOM.delay = document.getElementById('delay');
  DOM.delayIcon = document.getElementById('delayIcon');
  DOM.next = document.getElementById('next');
  DOM.toggleBtn = document.getElementById('toggleBtn');
  DOM.refreshBtn = document.getElementById('refreshBtn');
  DOM.updateInfo = document.getElementById('updateInfo');
}

function initializeEventListeners() {
  DOM.toggleBtn?.addEventListener('click', handleToggleDirection);
  DOM.refreshBtn?.addEventListener('click', handleManualRefresh);
  document.getElementById('retryBtn')?.addEventListener('click', handleRetry);
}

/* ============================================
   EVENT HANDLERS
   ============================================ */

function handleToggleDirection() {
  STATE.currentDirection = STATE.currentDirection === 'bordeaux' ? 'arcachon' : 'bordeaux';
  animateButtonToggle();
  fetchTrains();
}

function handleManualRefresh() {
  DOM.refreshBtn.classList.add('loading');
  fetchTrains().finally(() => {
    DOM.refreshBtn.classList.remove('loading');
  });
}

function handleRetry() {
  showLoading();
  fetchTrains();
}

function animateButtonToggle() {
  if (!DOM.toggleBtn) return;
  DOM.toggleBtn.style.transform = 'scale(0.95)';
  setTimeout(() => {
    DOM.toggleBtn.style.transform = 'scale(1)';
  }, CONFIG.ANIMATION_DURATION / 2);
}

/* ============================================
   API & FETCH
   ============================================ */

async function fetchTrains() {
  try {
    showLoading();
    
    const response = await fetch(CONFIG.API_URL);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    
    if (!data.departures || !Array.isArray(data.departures)) {
      throw new Error('Format de données invalide');
    }
    
    const filtered = filterTrainsByDirection(data.departures);
    
    if (filtered.length === 0) {
      showError('Aucun train trouvé pour cette direction');
      return;
    }
    
    STATE.trains.current = filtered[0];
    STATE.trains.next = filtered[1] || null;
    STATE.lastFetchTime = new Date();
    
    updateUI();
    showContent();
    startCountdownTimer();
    
  } catch (error) {
    console.error('Erreur lors de la récupération des trains:', error);
    showError(error.message);
  }
}

function filterTrainsByDirection(departures) {
  return departures.filter(dep => {
    const direction = dep.display_informations?.direction?.toLowerCase() || '';
    return direction.includes(STATE.currentDirection);
  });
}

/* ============================================
   UI UPDATES
   ============================================ */

function updateUI() {
  if (!STATE.trains.current) return;

  const current = STATE.trains.current;
  const next = STATE.trains.next;

  // Mise à jour de l'heure
  const departureTime = extractTime(current.stop_date_time.departure_date_time);
  DOM.time.textContent = departureTime;
  DOM.time.style.animation = 'none';
  
  // Force reflow pour relancer l'animation
  void DOM.time.offsetHeight;
  DOM.time.style.animation = 'fadeIn 250ms ease-out';

  // Mise à jour du prochain train
  DOM.next.textContent = next 
    ? extractTime(next.stop_date_time.departure_date_time)
    : '--:--';

  // Mise à jour de la direction
  const directionText = STATE.currentDirection.charAt(0).toUpperCase() + STATE.currentDirection.slice(1);
  DOM.direction.textContent = directionText;

  // Mise à jour de la voie
  const platform =
  current.stop_point?.stop_area?.name ||
  current.stop_point?.name ||
  null;

  DOM.platform.textContent = platform
  ? `Voie ${platform}`
  : "Voie non indiquée";

DOM.platform.textContent = platform
  ? `Voie ${platform}`
  : "Voie non indiquée";

  // Mise à jour du statut de retard
  updateDelayStatus(current);

  // Mise à jour de la couleur
  updateCardColor();

  // Mise à jour de l'info de mise à jour
  updateLastUpdateInfo();
}

function updateDelayStatus(train) {
  const baseTime = train.stop_date_time.base_departure_date_time;
  const realTime = train.stop_date_time.departure_date_time;
  const delay = calculateDelay(baseTime, realTime);

  if (delay > 0) {
    DOM.delay.textContent = `+${delay} min`;
    DOM.delay.classList.add('late');
    DOM.delayIcon.textContent = '⏱️';
    DOM.delayIcon.classList.add('late');
  } else if (delay < 0) {
    DOM.delay.textContent = `${delay} min (avance)`;
    DOM.delay.classList.remove('late');
    DOM.delayIcon.textContent = '✈️';
    DOM.delayIcon.classList.remove('late');
  } else {
    DOM.delay.textContent = 'À l\'heure';
    DOM.delay.classList.remove('late');
    DOM.delayIcon.textContent = '✓';
    DOM.delayIcon.classList.remove('late');
  }
}

function updateCardColor() {
  const colorClass = STATE.currentDirection === 'bordeaux' ? 'bordeaux' : 'arcachon';
  DOM.trainCard.className = `train-card ${colorClass}`;
}

function updateLastUpdateInfo() {
  if (!DOM.updateInfo) return;
  
  const now = new Date();
  const diffSeconds = Math.floor((now - STATE.lastFetchTime) / 1000);
  
  if (diffSeconds < 60) {
    DOM.updateInfo.textContent = 'À jour maintenant';
  } else if (diffSeconds < 120) {
    DOM.updateInfo.textContent = 'Actualisé il y a 1 minute';
  } else {
    DOM.updateInfo.textContent = `Actualisé il y a ${Math.floor(diffSeconds / 60)} minutes`;
  }
}

/* ============================================
   COUNTDOWN TIMER
   ============================================ */

let countdownInterval = null;

function startCountdownTimer() {
  clearInterval(countdownInterval);
  
  function updateCountdown() {
    if (!STATE.trains.current) return;
    
    const departureTime = STATE.trains.current.stop_date_time.departure_date_time;
    const minutes = calculateMinutesUntilDeparture(departureTime);
    
    DOM.countdown.textContent = `${Math.max(0, minutes)} min`;
    
    if (minutes <= 0) {
      clearInterval(countdownInterval);
      fetchTrains();
    }
  }
  
  updateCountdown();
  countdownInterval = setInterval(updateCountdown, CONFIG.COUNTDOWN_INTERVAL);
}

/* ============================================
   AUTO REFRESH
   ============================================ */

let autoRefreshInterval = null;

function startAutoRefresh() {
  clearInterval(autoRefreshInterval);
  autoRefreshInterval = setInterval(() => {
    fetchTrains();
  }, CONFIG.REFRESH_INTERVAL);
}

/* ============================================
   UI STATE MANAGEMENT
   ============================================ */

function showLoading() {
  STATE.isLoading = true;
  DOM.skeletonLoader.style.display = 'flex';
  DOM.cardContent.style.display = 'none';
  DOM.errorState.style.display = 'none';
}

function showContent() {
  STATE.isLoading = false;
  DOM.skeletonLoader.style.display = 'none';
  DOM.cardContent.style.display = 'flex';
  DOM.errorState.style.display = 'none';
}

function showError(message) {
  STATE.isLoading = false;
  DOM.skeletonLoader.style.display = 'none';
  DOM.cardContent.style.display = 'none';
  DOM.errorState.style.display = 'flex';
  
  const errorTitle = DOM.errorState.querySelector('.error-title');
  if (errorTitle) {
    errorTitle.textContent = 'Erreur de chargement';
  }
  
  const errorMessage = DOM.errorState.querySelector('.error-message');
  if (errorMessage) {
    errorMessage.textContent = message || 'Une erreur est survenue. Veuillez réessayer.';
  }
}

/* ============================================
   UTILITY FUNCTIONS
   ============================================ */

function extractTime(isoString) {
  if (!isoString || isoString.length < 13) return '--:--';
  
  const hours = isoString.slice(9, 11);
  const minutes = isoString.slice(11, 13);
  
  return `${hours}:${minutes}`;
}

function parseDateTime(isoString) {
  if (!isoString || isoString.length < 13) return null;
  
  try {
    const year = parseInt(isoString.slice(0, 4), 10);
    const month = parseInt(isoString.slice(4, 6), 10) - 1;
    const day = parseInt(isoString.slice(6, 8), 10);
    const hour = parseInt(isoString.slice(9, 11), 10);
    const minute = parseInt(isoString.slice(11, 13), 10);
    
    return new Date(year, month, day, hour, minute);
  } catch (error) {
    console.error('Erreur lors du parsing de la date:', error);
    return null;
  }
}

function calculateMinutesUntilDeparture(isoString) {
  const departureDate = parseDateTime(isoString);
  if (!departureDate) return -1;
  
  const now = new Date();
  const diffMs = departureDate - now;
  
  return Math.max(0, Math.round(diffMs / 60000));
}

function calculateDelay(baseTimeString, realTimeString) {
  const baseDate = parseDateTime(baseTimeString);
  const realDate = parseDateTime(realTimeString);
  
  if (!baseDate || !realDate) return 0;
  
  const diffMs = realDate - baseDate;
  return Math.round(diffMs / 60000);
}

/* ============================================
   CLEANUP
   ============================================ */

window.addEventListener('beforeunload', () => {
  clearInterval(countdownInterval);
  clearInterval(autoRefreshInterval);
});