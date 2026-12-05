import styled from 'styled-components';

const StyledWrapper = styled.div`
  .bruno-modal-card.modal-sm {
    width: 500px;
  }

  .save-request-form {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .form-section {
    display: flex;
    flex-direction: column;
  }

  .form-label {
    display: block;
    font-weight: 500;
    margin-bottom: 8px;
    color: ${(props) => props.theme.text};
  }

  .form-input {
    display: block;
    width: 100%;
    line-height: 1.42857143;
    padding: 0.45rem;
    border-radius: ${(props) => props.theme.border.radius.sm};
    background-color: ${(props) => props.theme.input.bg};
    border: 1px solid ${(props) => props.theme.input.border};
    color: ${(props) => props.theme.text};
    transition: border-color ease-in-out 0.1s;

    &:focus {
      border: solid 1px ${(props) => props.theme.input.focusBorder} !important;
      outline: none !important;
    }
  }
`;

export default StyledWrapper;
