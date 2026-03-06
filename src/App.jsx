import { useState, useReducer } from 'react'
import StepIndicator from './components/shared/StepIndicator'
import Step1_LicenseInventory from './components/steps/Step1_LicenseInventory'
import Step2_Workloads from './components/steps/Step2_Workloads'
import Step3_Recommendation from './components/steps/Step3_Recommendation'
import Step4_TCO from './components/steps/Step4_TCO'
import Step5_BusinessCase from './components/steps/Step5_BusinessCase'
import Step6_NextSteps from './components/steps/Step6_NextSteps'

const STEPS = [
  { number: 1, label: 'License Inventory' },
  { number: 2, label: 'Workloads' },
  { number: 3, label: 'Recommendations' },
  { number: 4, label: 'TCO' },
  { number: 5, label: 'Business Case' },
  { number: 6, label: 'Next Steps' },
]

const initialState = {
  customer: {
    name: '',
    region: 'eastus',
    pricingModel: '3-year RI',
    ahbEligible: true,
    saActive: true,
    currency: 'USD',
    eaDiscount: 0,
  },
  pools: [],
  workloads: [],
  recommendations: [],
  tcoResults: null,
  pricingData: null,
}

function appReducer(state, action) {
  switch (action.type) {
    case 'SET_CUSTOMER':
      return { ...state, customer: { ...state.customer, ...action.payload } }
    case 'SET_POOLS':
      return { ...state, pools: action.payload }
    case 'SET_WORKLOADS':
      return { ...state, workloads: action.payload }
    case 'SET_RECOMMENDATIONS':
      return { ...state, recommendations: action.payload }
    case 'SET_TCO_RESULTS':
      return { ...state, tcoResults: action.payload }
    case 'SET_PRICING_DATA':
      return { ...state, pricingData: action.payload }
    case 'RESET':
      return initialState
    default:
      return state
  }
}

export default function App() {
  const [currentStep, setCurrentStep] = useState(1)
  const [state, dispatch] = useReducer(appReducer, initialState)
  const [maxVisitedStep, setMaxVisitedStep] = useState(1)

  const goToStep = (step) => {
    if (step >= 1 && step <= 6 && step <= maxVisitedStep + 1) {
      setCurrentStep(step)
      if (step > maxVisitedStep) setMaxVisitedStep(step)
    }
  }

  const goNext = () => goToStep(currentStep + 1)
  const goBack = () => goToStep(currentStep - 1)

  const renderStep = () => {
    switch (currentStep) {
      case 1:
        return <Step1_LicenseInventory state={state} dispatch={dispatch} onNext={goNext} />
      case 2:
        return <Step2_Workloads state={state} dispatch={dispatch} onNext={goNext} onBack={goBack} />
      case 3:
        return <Step3_Recommendation state={state} dispatch={dispatch} onNext={goNext} onBack={goBack} />
      case 4:
        return <Step4_TCO state={state} dispatch={dispatch} onNext={goNext} onBack={goBack} />
      case 5:
        return <Step5_BusinessCase state={state} dispatch={dispatch} onNext={goNext} onBack={goBack} />
      case 6:
        return <Step6_NextSteps state={state} dispatch={dispatch} onBack={goBack} />
      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA]">
      <header className="bg-[#0078D4] text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <h1 className="text-2xl font-semibold">Azure SQL Migration Proposal Builder</h1>
          {state.customer.name && (
            <p className="text-blue-100 text-sm mt-1">Customer: {state.customer.name}</p>
          )}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6">
        <StepIndicator steps={STEPS} currentStep={currentStep} maxVisitedStep={maxVisitedStep} onStepClick={goToStep} />
        <main className="mt-6">{renderStep()}</main>
      </div>

      <footer className="border-t border-gray-200 mt-12 py-4 text-center text-xs text-gray-500 px-6">
        This tool provides directional estimates using current Azure retail pricing. Actual costs depend on usage patterns, negotiated EA/CSP pricing, and final configuration. Consult the Azure Pricing Calculator and your Microsoft account team for a formal quote.
      </footer>
    </div>
  )
}
