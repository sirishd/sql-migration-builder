export default function StepIndicator({ steps, currentStep, maxVisitedStep, onStepClick }) {
  return (
    <nav className="flex items-center justify-between bg-white rounded-lg shadow-sm px-4 py-3">
      {steps.map((step, i) => {
        const isActive = step.number === currentStep
        const isCompleted = step.number < currentStep
        const isClickable = step.number <= maxVisitedStep + 1

        return (
          <div key={step.number} className="flex items-center flex-1">
            <button
              onClick={() => isClickable && onStepClick(step.number)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors
                ${isActive ? 'bg-[#0078D4] text-white' : ''}
                ${isCompleted ? 'text-[#107C10] cursor-pointer hover:bg-green-50' : ''}
                ${!isActive && !isCompleted && isClickable ? 'text-gray-600 cursor-pointer hover:bg-gray-50' : ''}
                ${!isClickable ? 'text-gray-300 cursor-not-allowed' : ''}
              `}
              disabled={!isClickable}
            >
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2
                ${isActive ? 'border-white bg-white/20 text-white' : ''}
                ${isCompleted ? 'border-[#107C10] bg-[#107C10] text-white' : ''}
                ${!isActive && !isCompleted ? 'border-current' : ''}
              `}>
                {isCompleted ? '✓' : step.number}
              </span>
              <span className="hidden md:inline">{step.label}</span>
            </button>
            {i < steps.length - 1 && (
              <div className={`flex-1 h-0.5 mx-2 ${step.number < currentStep ? 'bg-[#107C10]' : 'bg-gray-200'}`} />
            )}
          </div>
        )
      })}
    </nav>
  )
}
