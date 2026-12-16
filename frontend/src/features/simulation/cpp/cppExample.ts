import type { WaterScenario } from '../waterBalance';

export const cppExample = `#include <algorithm>
#include <cmath>
#include <iomanip>
#include <iostream>

int main() {
    // Tank capacity (m3), starting level (%), inflow (m3/h),
    // demand (m3/h), and simulation duration (h).
    double capacity, startingPercent, inflow, demand, hours;
    if (!(std::cin >> capacity >> startingPercent >> inflow >> demand >> hours)
        || !std::isfinite(capacity) || !std::isfinite(startingPercent)
        || !std::isfinite(inflow) || !std::isfinite(demand) || !std::isfinite(hours)
        || capacity <= 0 || startingPercent < 0 || startingPercent > 100
        || inflow < 0 || demand < 0 || hours <= 0) {
        std::cerr << "Enter five valid numbers for the tank scenario.\\n";
        return 1;
    }

    const double initial = capacity * startingPercent / 100.0;
    const double net = inflow - demand;
    const double projected = initial + net * hours;
    const double reserve = std::clamp(projected, 0.0, capacity);
    std::cout << std::fixed << std::setprecision(2);
    std::cout << "Reserve at end: " << reserve << " m3\\n";
    std::cout << "Tank level: " << reserve / capacity * 100.0 << "%\\n";
    std::cout << "Unmet demand: " << std::max(0.0, -projected) << " m3\\n";
    std::cout << "Overflow: " << std::max(0.0, projected - capacity) << " m3\\n";
    if (net < 0 && initial / -net <= hours) {
        std::cout << "Tank empty after: " << initial / -net << " h\\n";
    }
}
`;

export function scenarioInput({ capacity, startPercent, inflow, demand, hours }: WaterScenario) {
  return [capacity, startPercent, inflow, demand, hours].join(' ') + '\n';
}
