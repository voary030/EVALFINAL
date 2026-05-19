// services/benefice/index.js
export {
  loadDailyBenefice,
  loadTotalBenefice,
  applyStrategy,
  getTodayDate,
  registerStrategy,
  listStrategies,
  computeLineBenefice,
} from './beneficeService'

export {
  computeTotalBenefice,
  computeDailyBenefice,
  groupBeneficeByDay,
  runStrategy,
} from './beneficeCalculator'
