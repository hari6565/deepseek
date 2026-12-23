"use client";

import React, { useRef, useState, useEffect, forwardRef, useImperativeHandle } from "react";
import SignatureCanvas from "react-signature-canvas";
import { useGlobal } from "@/context/GlobalContext";
import { useEventBus } from "@/context/EventBusContext";
import { useInfoMsg } from "@/app/components/infoMsgHandler";
import { Tooltip } from "./Tooltip";
import { HeaderPosition, TooltipProps as TooltipPropsType, ComponentEvents } from "@/types/global";
import { getBorderRadiusClass } from "@/app/utils/branding";
import { CommonHeaderAndTooltip } from "./CommonHeaderAndTooltip";

export interface SignatureRef {
  clear: () => void;
  toDataURL: (type?: string, encoderOptions?: number) => string;
  fromDataURL: (dataURL: string) => void;
  isEmpty: () => boolean;
}

interface SignatureProps {
  nodeId?: string;
  value?: string;
  title?: string;
  headerText?: string;
  headerPosition?: HeaderPosition;
  needTooltip?: boolean;
  tooltipProps?: TooltipPropsType;
  disabled?: boolean;
  readOnly?: boolean;
  require?: boolean;
  penColor?: string;
  backgroundColor?: string;
  needClear?: boolean;
  clearButtonText?: string;
  onChange?: (signature: string) => void;
  onEnd?: () => void;
  onClear?: () => void;
  events?: ComponentEvents[];
  className?: string;
  // validation
  validationState?: 'valid' | 'invalid';
  errorMessage?: string;
}

export const Signature = forwardRef<SignatureRef, SignatureProps>(({
  nodeId,
  value = "",
  title,
  headerText,
  headerPosition = "top",
  needTooltip = false,
  tooltipProps,
  disabled = false,
  readOnly = false,
  require = false,
  penColor,
  backgroundColor,
  needClear = false,
  clearButtonText = "Clear",
  onChange,
  onEnd,
  onClear,
  events,
  className = "",
  validationState,
  errorMessage,
}, ref) => {
  const { theme, branding } = useGlobal();
  const eventBus = useEventBus();
  const showToast = useInfoMsg();

  // Show danger toast when validation fails — mirrors Checkbox's validationState useEffect
  useEffect(() => {
    if (validationState === 'invalid' && errorMessage) {
      showToast(errorMessage, 'danger');
    }
  }, [validationState, errorMessage]);
  const sigCanvas = useRef<SignatureCanvas>(null);
  const [isDisabled, setIsDisabled] = useState(disabled);
  const [isVisible, setIsVisible] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Expose methods via ref
  useImperativeHandle(ref, () => ({
    clear: () => {
      sigCanvas.current?.clear();
    },
    toDataURL: (type?: string, encoderOptions?: number) => {
      return sigCanvas.current?.toDataURL(type, encoderOptions) || "";
    },
    fromDataURL: (dataURL: string) => {
      sigCanvas.current?.fromDataURL(dataURL);
    },
    isEmpty: () => {
      return sigCanvas.current?.isEmpty() ?? true;
    },
  }));

  // Load existing signature
  useEffect(() => {
    if (sigCanvas.current && value) {
      sigCanvas.current.fromDataURL(value);
    }
  }, [value]);

  // Subscribe to riseListen events
  useEffect(() => {
    if (!nodeId || !events) return;

    const unsubscribers: (() => void)[] = [];

    events.forEach(event => {
      if (event.enabled && event.riseListen) {
        event.riseListen.forEach(listener => {
          const subscribe = listener.listenerType === "type1"
            ? eventBus.subscribeGlobal
            : (key: string, cb: any) => eventBus.subscribe(key, nodeId, cb);

          const unsubscribe = subscribe(listener.key, (payload) => {
            switch (listener.key) {
              case "hideElement":
                setIsVisible(false);
                break;
              case "showElement":
                setIsVisible(true);
                break;
              case "disableElement":
                setIsDisabled(true);
                break;
              case "enableElement":
                setIsDisabled(false);
                break;
              case "clearHandler":
                handleClear();
                break;
              case "refreshElement":
                if (payload.data?.value !== undefined) {
                  if (sigCanvas.current) {
                    if (payload.data.value) {
                      sigCanvas.current.fromDataURL(payload.data.value);
                    } else {
                      sigCanvas.current.clear();
                    }
                  }
                }
                break;
              default:
                console.log(`Signature ${nodeId} received event: ${listener.key}`, payload);
            }
          });

          unsubscribers.push(unsubscribe);
        });
      }
    });

    return () => {
      unsubscribers.forEach(unsub => unsub());
    };
  }, [nodeId, events, eventBus]);

  const handleEnd = () => {
    if (sigCanvas.current && !isDisabled && !readOnly) {
      const signature = sigCanvas.current.toDataURL();
      onChange?.(signature);
      onEnd?.();

      // Emit rise events when signature ends
      const onEndEvent = events?.find(e => e.name === "onEnd" || e.name === "onChange");
      if (onEndEvent?.enabled && onEndEvent.rise && nodeId) {
        onEndEvent.rise.forEach(riseEvent => {
          eventBus.emit(riseEvent.key, {
            nodeId,
            data: { value: signature },
          });
        });
      }
    }
  };

  const handleClear = () => {
    if (sigCanvas.current && !isDisabled && !readOnly) {
      sigCanvas.current.clear();
      onChange?.("");
      // lets the caller drop the stored value and re-run its validation
      onClear?.();

      // Emit rise events when cleared
      const onChangeEvent = events?.find(e => e.name === "onChange");
      if (onChangeEvent?.enabled && onChangeEvent.rise && nodeId) {
        onChangeEvent.rise.forEach(riseEvent => {
          eventBus.emit(riseEvent.key, {
            nodeId,
            data: { value: "" },
          });
        });
      }
    }
  };

  const isDark = theme === "dark" || theme === "dark-hc";

  // Helper to convert hex to rgba
  const hexToRgba = (hex: string, alpha: number) => {
    const r = parseInt(hex?.slice(1, 3), 16);
    const g = parseInt(hex?.slice(3, 5), 16);
    const b = parseInt(hex?.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };

  // Determine pen and background colors based on theme
  const defaultPenColor = penColor || (isDark ? "#fff" : "#000");
  const defaultBackgroundColor = backgroundColor || (isDark ? "#1F2937" : "#fff");
  const isInvalid = validationState === "invalid";
  // invalid always wins, so hover/focus can never paint the failure away
  const restingBorderColor = isDark ? "#4B5563" : "#D1D5DB";
  const currentBorderColor = isInvalid
    ? "#EF4444"
    : isDisabled || readOnly
      ? restingBorderColor
      : isFocused
        ? branding.selectionColor
        : isHovered
          ? branding.hoverColor
          : restingBorderColor;

  const signatureElement = (
    <div className={`w-full h-full flex flex-col overflow-hidden  ${className}`}>
      {title && (
        <h3
          className={`mb-2 font-semibold ${
            isDark ? "text-gray-200" : "text-gray-700"
          }`}
          style={{ fontFamily: "var(--font-body)" }}
        >
          {title}
          {require && !headerText && (
            <span className="ml-0.5 text-red-500">*</span>
          )}
        </h3>
      )}

      <div className="h-full w-full flex-1 overflow-hidden">
        <SignatureCanvas
          ref={sigCanvas}
          canvasProps={{
            tabIndex: 0,
            className: `
              w-full
              border-2
              ${getBorderRadiusClass(branding.borderRadius)}
              ${isDisabled || readOnly ? "cursor-not-allowed opacity-50" : "cursor-crosshair"}
              transition-all duration-200
              focus:outline-none
            `,
            // borderColor/boxShadow are driven from state, never written imperatively onto the
            // element: an inline style React does not own would survive re-renders and keep the
            // resting colour visible after the field turns invalid.
            style: {
              width: "100%",
              height: "100%",
              borderRadius: "var(--border-radius)",
              fontFamily: "var(--font-body)",
              borderColor: currentBorderColor,
              boxShadow: isFocused && !isDisabled && !readOnly
                ? `0 0 0 3px ${hexToRgba(isInvalid ? "#EF4444" : branding.selectionColor, 0.2)}`
                : "none",
            },
            onMouseEnter: () => {
              if (!isDisabled && !readOnly) {
                setIsHovered(true);
              }
            },
            onMouseLeave: () => {
              setIsHovered(false);
            },
            onClick: (e: React.MouseEvent<HTMLCanvasElement>) => {
              if (!isDisabled && !readOnly) {
                e.currentTarget.focus();
              }
            },
            onFocus: () => {
              if (!isDisabled && !readOnly) {
                setIsFocused(true);
              }
            },
            onBlur: () => {
              setIsFocused(false);
            },
          }}
          penColor={defaultPenColor}
          backgroundColor={defaultBackgroundColor}
          onEnd={handleEnd}
          clearOnResize={false}
        />
      </div>

      {needClear && (
        <button
          onClick={handleClear}
          disabled={isDisabled || readOnly}
          className={`
            mt-2
            px-4
            py-2
            font-medium
            ${getBorderRadiusClass(branding.borderRadius)}
            transition-all duration-200
            focus:outline-none
            ${isDisabled || readOnly
              ? "opacity-50 cursor-not-allowed bg-gray-300 text-gray-500"
              : ""
            }
          `}
          style={{
            fontFamily: "var(--font-body)",
            borderRadius: "var(--border-radius)",
            backgroundColor: isDisabled || readOnly ? undefined : branding.brandColor,
            color: isDisabled || readOnly ? undefined : "#ffffff",
          }}
          onMouseEnter={(e) => {
            if (!isDisabled && !readOnly) {
              e.currentTarget.style.backgroundColor = branding.hoverColor;
            }
          }}
          onMouseLeave={(e) => {
            if (!isDisabled && !readOnly) {
              e.currentTarget.style.backgroundColor = branding.brandColor;
            }
          }}
          onFocus={(e) => {
            if (!isDisabled && !readOnly) {
              e.currentTarget.style.backgroundColor = branding.selectionColor;
            }
          }}
          onBlur={(e) => {
            if (!isDisabled && !readOnly) {
              e.currentTarget.style.boxShadow = "none";
            }
          }}
        >
          {clearButtonText}
        </button>
      )}

      {isInvalid && errorMessage && (
        <span
          className="mt-1 text-xs text-red-500"
          style={{ fontFamily: "var(--font-body)" }}
        >
          {errorMessage}
        </span>
      )}
    </div>
  );
  

  // Don't render if hidden by event
  if (!isVisible) {
    return null;
  }


return (
  <CommonHeaderAndTooltip
    needTooltip={needTooltip}
    tooltipProps={tooltipProps}
    headerText={headerText}
    headerPosition={headerPosition}
    className={className}
    fillContainer
    required={require}
  >
    {signatureElement}
  </CommonHeaderAndTooltip>
);
});

Signature.displayName = "Signature";