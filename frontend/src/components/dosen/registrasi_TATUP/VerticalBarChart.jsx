import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { buildNiceScale } from './registrasiTAHelpers';

const VerticalBarChart = ({ dataList = [] }) => {
  const maxCount = useMemo(() => {
    if (!dataList || dataList.length === 0) return 0;
    return Math.max(...dataList.map((d) => d.count), 0);
  }, [dataList]);

  const { niceMax, ticks } = useMemo(() => buildNiceScale(maxCount), [maxCount]);
  const yTicksDesc = useMemo(() => [...ticks].reverse(), [ticks]);

  return (
    <div className="rta-vchart">
      <div className="rta-vchart-scroll">
        <div className="rta-vchart-inner">
          <div className="rta-vchart-y-axis">
            {yTicksDesc.map((val) => (
              <span key={val} className="rta-vchart-y-tick">
                {val}
              </span>
            ))}
          </div>

          <div className="rta-vchart-plot">
            <div className="rta-vchart-grid">
              {yTicksDesc.map((val) => (
                <div
                  key={val}
                  className={`rta-vchart-grid-line${
                    val === 0 ? ' rta-vchart-grid-line--base' : ''
                  }`}
                />
              ))}
            </div>

            <div className="rta-vchart-bars">
              {dataList.map((item, idx) => {
                const heightPercent = niceMax > 0 ? (item.count / niceMax) * 100 : 0;
                const isActive = item.count > 0;

                return (
                  <div key={`${item.shortLabel}-${idx}`} className="rta-vchart-col">
                    <span
                      className={`rta-vchart-value${
                        isActive ? ' rta-vchart-value--active' : ''
                      }`}
                    >
                      {item.count}
                    </span>

                    <div className="rta-vchart-bar-track">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{
                          height: isActive ? `${Math.max(heightPercent, 4)}%` : '4px',
                        }}
                        transition={{ duration: 0.55, ease: 'easeOut', delay: idx * 0.06 }}
                        whileHover={{ scaleY: 1.03, filter: 'brightness(1.08)' }}
                        className={`rta-vchart-bar${
                          isActive ? ' rta-vchart-bar--active' : ''
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rta-vchart-x-axis">
              {dataList.map((item, idx) => (
                <div
                  key={`${item.shortLabel}-${idx}`}
                  className="rta-vchart-x-label"
                  title={item.label}
                >
                  {item.shortLabel}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default VerticalBarChart;