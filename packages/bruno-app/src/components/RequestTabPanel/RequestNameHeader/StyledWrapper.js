import styled from 'styled-components';

// TUNING KNOBS: look of the request name header above the URL bar. Change these to try other
// sizes (13px / 14px / 16px for the name) or weights (500 medium, 600 semibold, 700 bold).
export const REQUEST_NAME_FONT_SIZE = '14px';
export const REQUEST_NAME_FONT_WEIGHT = 600;
export const REQUEST_LOCATION_FONT_SIZE = '12px';

const StyledWrapper = styled.div`
  margin-bottom: 6px;

  .header-row {
    display: flex;
    align-items: center;
    min-width: 0;
    white-space: nowrap;

    &.not-editing {
      overflow: hidden;
    }
  }

  .location {
    flex: 0 9999 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: ${REQUEST_LOCATION_FONT_SIZE};
    color: ${(props) => props.theme.colors.text.muted};
  }

  .separator {
    flex-shrink: 0;
    margin: 0 0.25rem;
    font-size: ${REQUEST_LOCATION_FONT_SIZE};
    color: ${(props) => props.theme.colors.text.muted};
  }

  .name {
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    font-size: ${REQUEST_NAME_FONT_SIZE};
    font-weight: ${REQUEST_NAME_FONT_WEIGHT};
    color: ${(props) => props.theme.text};
  }

  .edit-button {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    margin-left: 0.375rem;
    padding: 2px;
    opacity: 0;
    background: transparent;
    border: none;
    cursor: pointer;
    color: ${(props) => props.theme.colors.text.muted};

    &:hover {
      color: ${(props) => props.theme.text};
    }
  }

  .header-row:hover .edit-button,
  .edit-button:focus-visible {
    opacity: 1;
  }

  .name-input {
    flex: 1;
    min-width: 0;
    padding: 1px 6px;
    font-size: ${REQUEST_NAME_FONT_SIZE};
    font-weight: ${REQUEST_NAME_FONT_WEIGHT};
    color: ${(props) => props.theme.text};
    background: ${(props) => props.theme.input.bg};
    border: 1px solid ${(props) => props.theme.input.border};
    border-radius: 4px;
    outline: none;

    &:focus {
      border-color: ${(props) => props.theme.input.focusBorder};
    }
  }

  .error {
    margin-top: 2px;
    font-size: ${REQUEST_LOCATION_FONT_SIZE};
    color: ${(props) => props.theme.colors.text.danger};
  }
`;

export default StyledWrapper;
