import React, { useRef, useEffect, useCallback, forwardRef, useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import toast from 'react-hot-toast';
import { normalizePath } from 'utils/common/path';
import Modal from 'components/Modal';
import { useDispatch, useSelector, useStore } from 'react-redux';
import { newHttpRequest, newGrpcRequest, newWsRequest } from 'providers/ReduxStore/slices/collections/actions';
import HttpMethodSelector from 'components/RequestPane/QueryUrl/HttpMethodSelector';
import { findItemInCollection } from 'utils/collections';
import { DEFAULT_COLLECTION_FORMAT } from 'utils/common/constants';
import CollectionLocationPicker from 'components/CollectionLocationPicker';
import { getPresetDefaults } from './presets';
import { getRequestFromCurlCommand } from 'utils/curl';
import { IconArrowBackUp, IconCaretDown, IconEdit } from '@tabler/icons';
import { sanitizeName, validateName, validateNameError } from 'utils/common/regex';
import Dropdown from 'components/Dropdown';
import PathDisplay from 'components/PathDisplay';
import Portal from 'components/Portal';
import Help from 'components/Help';
import StyledWrapper from './StyledWrapper';
import SingleLineEditor from 'components/SingleLineEditor/index';
import { useTheme } from 'styled-components';
import Button from 'ui/Button';

const FORM_ID = 'new-request-form';

// `collectionUid` / `item` (a folder) only choose where the location picker starts; the request is
// created wherever the picker points when the form is submitted.
const NewRequest = ({ collectionUid, item, onClose }) => {
  const dispatch = useDispatch();
  const inputRef = useRef();

  const storedTheme = useTheme();

  const store = useStore();
  const initialCollection = useSelector((state) =>
    collectionUid ? state.collections.collections?.find((c) => c.uid === collectionUid) : null
  );
  // { collectionPathname, folderUid } from the picker, null while it shows the collection list
  const [location, setLocation] = useState(() =>
    initialCollection
      ? { collectionPathname: initialCollection.pathname, folderUid: item ? item.uid : null }
      : null
  );

  const targetCollection = useSelector((state) =>
    location
      ? state.collections.collections?.find((c) => normalizePath(c.pathname) === normalizePath(location.collectionPathname))
      : null
  );
  const targetFolder = targetCollection && location.folderUid
    ? findItemInCollection(targetCollection, location.folderUid)
    : null;

  // The collection whose presets last pre-filled the form, and what they pre-filled. Moving the
  // picker into another collection re-applies presets only to fields still holding these values.
  const initialPresets = getPresetDefaults(targetCollection);
  const prefillRef = useRef({
    collectionPathname: targetCollection ? normalizePath(targetCollection.pathname) : null,
    ...initialPresets
  });
  const [curlRequestTypeDetected, setCurlRequestTypeDetected] = useState(null);
  const [showFilesystemName, toggleShowFilesystemName] = useState(false);

  const dropdownTippyRef = useRef();
  const onDropdownCreate = (ref) => (dropdownTippyRef.current = ref);

  const advancedDropdownTippyRef = useRef();
  const onAdvancedDropdownCreate = (ref) => (advancedDropdownTippyRef.current = ref);

  const Icon = forwardRef((props, ref) => {
    return (
      <div ref={ref} className="flex items-center justify-end auth-type-label select-none">
        {curlRequestTypeDetected === 'http-request' ? 'HTTP' : 'GraphQL'}
        <IconCaretDown className="caret ml-1 mr-1" size={14} strokeWidth={2} />
      </div>
    );
  });

  // This function analyzes a given cURL command string and determines whether the request is a GraphQL or HTTP request.
  const identifyCurlRequestType = (url, headers, body) => {
    if (url.endsWith('/graphql')) {
      setCurlRequestTypeDetected('graphql-request');
      return;
    }

    const contentType = headers?.find((h) => h.name.toLowerCase() === 'content-type')?.value;
    if (contentType && contentType.includes('application/graphql')) {
      setCurlRequestTypeDetected('graphql-request');
      return;
    }

    setCurlRequestTypeDetected('http-request');
  };

  const curlRequestTypeChange = (type) => {
    setCurlRequestTypeDetected(type);
  };

  const [isEditing, toggleEditing] = useState(false);

  const formik = useFormik({
    initialValues: {
      requestName: '',
      filename: '',
      requestType: initialPresets.requestType,
      requestUrl: initialPresets.requestUrl,
      requestMethod: 'GET',
      curlCommand: ''
    },
    validationSchema: Yup.object({
      requestName: Yup.string()
        .trim()
        .min(1, 'must be at least 1 character')
        .max(255, 'must be 255 characters or less')
        .required('name is required'),
      filename: Yup.string()
        .trim()
        .min(1, 'must be at least 1 character')
        .max(255, 'must be 255 characters or less')
        .required('filename is required')
        .test('is-valid-filename', function (value) {
          const isValid = validateName(value);
          return isValid ? true : this.createError({ message: validateNameError(value) });
        })
        .test(
          'not-reserved',
          `The file names "collection" and "folder" are reserved in bruno`,
          (value) => !['collection', 'folder'].includes(value)
        ),
      curlCommand: Yup.string().when('requestType', {
        is: (requestType) => requestType === 'from-curl',
        then: Yup.string()
          .min(1, 'must be at least 1 character')
          .required('curlCommand is required')
          .test({
            name: 'curlCommand',
            message: `Invalid cURL Command`,
            test: (value) => getRequestFromCurlCommand(value) !== null
          })
      })
    }),
    onSubmit: (values) => {
      if (!targetCollection) return;

      const targetCollectionUid = targetCollection.uid;
      const targetItemUid = location.folderUid || null;
      const isGrpcRequest = values.requestType === 'grpc-request';
      const isWsRequest = values.requestType === 'ws-request';
      const filename = values.filename;

      if (isGrpcRequest) {
        dispatch(
          newGrpcRequest({
            requestName: values.requestName,
            filename: filename,
            requestType: values.requestType,
            requestUrl: values.requestUrl,
            collectionUid: targetCollectionUid,
            itemUid: targetItemUid
          })
        )
          .then(() => {
            toast.success('New request created!');
            onClose();
          })
          .catch((err) => toast.error(err ? err.message : 'An error occurred while adding the request'));

        // will need to handle import from grpcurl command when we support it, now it is just for creating new requests
      } else if (isWsRequest) {
        dispatch(newWsRequest({
          requestName: values.requestName,
          requestMethod: values.requestMethod,
          filename: filename,
          requestType: values.requestType,
          requestUrl: values.requestUrl,
          collectionUid: targetCollectionUid,
          itemUid: targetItemUid
        }))
          .then(() => {
            toast.success('New request created!');
            onClose();
          })
          .catch((err) => toast.error(err ? err.message : 'An error occurred while adding the request'));
      } else if (values.requestType === 'from-curl') {
        const request = getRequestFromCurlCommand(values.curlCommand, curlRequestTypeDetected);
        const settings = { encodeUrl: false, forwardAuthorizationHeader: false };

        dispatch(
          newHttpRequest({
            requestName: values.requestName,
            filename: filename,
            requestType: curlRequestTypeDetected,
            requestUrl: request.url,
            requestMethod: request.method,
            collectionUid: targetCollectionUid,
            itemUid: targetItemUid,
            headers: request.headers,
            body: request.body,
            auth: request.auth,
            settings: settings
          })
        )
          .then(() => {
            toast.success('New request created!');
            onClose();
          })
          .catch((err) => toast.error(err ? err.message : 'An error occurred while adding the request'));
      } else {
        dispatch(
          newHttpRequest({
            requestName: values.requestName,
            filename: filename,
            requestType: values.requestType,
            requestUrl: values.requestUrl,
            requestMethod: values.requestMethod,
            collectionUid: targetCollectionUid,
            itemUid: targetItemUid
          })
        )
          .then(() => {
            toast.success('New request created!');
            onClose();
          })
          .catch((err) => toast.error(err ? err.message : 'An error occurred while adding the request'));
      }
    }
  });

  useEffect(() => {
    if (inputRef && inputRef.current) {
      inputRef.current.focus();
    }
  }, [inputRef]);

  const handleLocationChange = (nextLocation) => {
    setLocation(nextLocation);
    if (!nextLocation) return;

    const nextCollection = store.getState().collections.collections?.find(
      (c) => normalizePath(c.pathname) === normalizePath(nextLocation.collectionPathname)
    );
    if (!nextCollection) return;

    const nextPathname = normalizePath(nextCollection.pathname);
    const prefilled = prefillRef.current;
    if (prefilled.collectionPathname === nextPathname) return;

    // Follow the new collection's presets, but only for fields the user hasn't changed.
    const nextPresets = getPresetDefaults(nextCollection);
    if (formik.values.requestType === prefilled.requestType) {
      formik.setFieldValue('requestType', nextPresets.requestType);
    }
    if (formik.values.requestUrl === prefilled.requestUrl) {
      formik.setFieldValue('requestUrl', nextPresets.requestUrl);
    }
    prefillRef.current = { collectionPathname: nextPathname, ...nextPresets };
  };

  const handlePaste = useCallback(
    (event) => {
      const clipboardData = event.clipboardData || window.clipboardData;
      const pastedData = clipboardData.getData('Text');

      // Check if pasted data looks like a cURL command
      const curlCommandRegex = /^\s*curl\s/i;
      if (curlCommandRegex.test(pastedData)) {
        // Switch to the 'from-curl' request type
        formik.setFieldValue('requestType', 'from-curl');
        formik.setFieldValue('curlCommand', pastedData);

        // Identify the request type
        const request = getRequestFromCurlCommand(pastedData);
        if (request) {
          identifyCurlRequestType(request.url, request.headers, request.body);
        }

        // Prevent the default paste behavior to avoid pasting into the textarea
        event.preventDefault();
      }
    },
    [formik]
  );

  const handleCurlCommandChange = (event) => {
    formik.handleChange(event);

    if (event.target.name === 'curlCommand') {
      const curlCommand = event.target.value;
      const request = getRequestFromCurlCommand(curlCommand);
      if (request) {
        identifyCurlRequestType(request.url, request.headers, request.body);
      }
    }
  };

  const collectionFormat = targetCollection?.format || DEFAULT_COLLECTION_FORMAT;

  const AdvancedOptions = forwardRef((props, ref) => {
    return (
      <div ref={ref} className="flex text-link cursor-pointer items-center">
        <button className="btn-advanced" type="button">
          Options
        </button>
        <IconCaretDown className="caret ml-1" size={14} strokeWidth={2} />
      </div>
    );
  });

  return (
    <Portal>
      <StyledWrapper>
        <Modal size="md" title="New Request" hideFooter handleCancel={onClose}>
          <form
            id={FORM_ID}
            className="bruno-form"
            onSubmit={formik.handleSubmit}
          >
            <div>
              <label htmlFor="requestName" className="block font-medium">
                Type
              </label>

              <div className="mt-2 grid grid-cols-3 gap-2">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      id="http-request"
                      name="requestType"
                      value="http-request"
                      checked={formik.values.requestType === 'http-request'}
                      onChange={formik.handleChange}
                      data-testid="http-request"
                    />
                    <label htmlFor="http-request" className="ml-1 cursor-pointer select-none">
                      HTTP
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      id="graphql-request"
                      name="requestType"
                      value="graphql-request"
                      checked={formik.values.requestType === 'graphql-request'}
                      onChange={formik.handleChange}
                      data-testid="graphql-request"
                    />
                    <label htmlFor="graphql-request" className="ml-1 cursor-pointer select-none">
                      GraphQL
                    </label>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      id="grpc-request"
                      name="requestType"
                      value="grpc-request"
                      checked={formik.values.requestType === 'grpc-request'}
                      onChange={formik.handleChange}
                      data-testid="grpc-request"
                    />
                    <label htmlFor="grpc-request" className="ml-1 cursor-pointer select-none">
                      gRPC
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      id="ws-request"
                      name="requestType"
                      value="ws-request"
                      checked={formik.values.requestType === 'ws-request'}
                      onChange={formik.handleChange}
                      data-testid="ws-request"
                    />
                    <label htmlFor="ws-request" className="ml-1 cursor-pointer select-none">
                      WebSocket
                    </label>
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      id="from-curl"
                      name="requestType"
                      value="from-curl"
                      checked={formik.values.requestType === 'from-curl'}
                      onChange={formik.handleChange}
                      data-testid="from-curl"
                    />
                    <label htmlFor="from-curl" className="ml-1 cursor-pointer select-none">
                      From cURL
                    </label>
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <label htmlFor="requestName" className="block font-medium">
                Request Name
              </label>
              <input
                id="request-name"
                type="text"
                name="requestName"
                placeholder="Request Name"
                ref={inputRef}
                className="block textbox mt-2 w-full"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck="false"
                onChange={(e) => {
                  formik.setFieldValue('requestName', e.target.value);
                  !isEditing && formik.setFieldValue('filename', sanitizeName(e.target.value));
                }}
                value={formik.values.requestName || ''}
                data-testid="request-name"
              />
              {formik.touched.requestName && formik.errors.requestName ? (
                <div className="text-red-500" data-testid="form-error">{formik.errors.requestName}</div>
              ) : null}
            </div>
            {showFilesystemName && (
              <div className="mt-4">
                <div className="flex items-center justify-between">
                  <label htmlFor="filename" className="flex items-center font-medium">
                    File Name <small className="font-normal text-muted ml-1">(on filesystem)</small>
                    <Help width="300">
                      <p>Bruno saves each request as a file in your collection's folder.</p>
                      <p className="mt-2">
                        You can choose a file name different from your request's name or one compatible with filesystem
                        rules.
                      </p>
                    </Help>
                  </label>
                  {isEditing ? (
                    <IconArrowBackUp
                      className="cursor-pointer opacity-50 hover:opacity-80"
                      size={16}
                      strokeWidth={1.5}
                      onClick={() => toggleEditing(false)}
                    />
                  ) : (
                    <IconEdit
                      className="cursor-pointer opacity-50 hover:opacity-80"
                      size={16}
                      strokeWidth={1.5}
                      onClick={() => toggleEditing(true)}
                      data-testid="filename-edit-icon"
                    />
                  )}
                </div>
                {isEditing ? (
                  <div className="relative flex flex-row gap-1 items-center justify-between">
                    <input
                      id="file-name"
                      type="text"
                      name="filename"
                      placeholder="File Name"
                      className="!pr-10 block textbox mt-2 w-full"
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck="false"
                      onChange={formik.handleChange}
                      value={formik.values.filename || ''}
                      data-testid="file-name"
                    />
                    <span className="absolute right-2 top-4 flex justify-center items-center file-extension">.{collectionFormat}</span>
                  </div>
                ) : (
                  <div className="relative flex flex-row gap-1 items-center justify-between">
                    <PathDisplay
                      baseName={formik.values.filename ? `${formik.values.filename}.${collectionFormat}` : ''}
                    />
                  </div>
                )}
                {formik.touched.filename && formik.errors.filename ? (
                  <div className="text-red-500" data-testid="form-error">{formik.errors.filename}</div>
                ) : null}
              </div>
            )}
            {formik.values.requestType !== 'from-curl' ? (
              <>
                <div className="mt-4">
                  <label htmlFor="request-url" className="block font-medium">
                    URL
                  </label>
                  <div className="flex items-center mt-2 ">
                    {!['grpc-request', 'ws-request'].includes(formik.values.requestType) ? (
                      <div className="flex items-center h-full method-selector-container">
                        <HttpMethodSelector
                          method={formik.values.requestMethod}
                          onMethodSelect={(val) => formik.setFieldValue('requestMethod', val)}
                          showCaret
                        />
                      </div>
                    ) : null}
                    <div
                      id="new-request-url"
                      data-testid="new-request-url"
                      className="flex px-2 items-center flex-grow input-container h-full min-w-0"
                    >
                      <SingleLineEditor
                        onRun={() => formik.handleSubmit()}
                        onPaste={handlePaste}
                        placeholder="Request URL"
                        value={formik.values.requestUrl || ''}
                        theme={storedTheme}
                        onChange={(value) => {
                          formik.handleChange({
                            target: {
                              name: 'requestUrl',
                              value: value
                            }
                          });
                        }}
                        collection={targetCollection}
                        item={targetFolder}
                        variablesAutocomplete={true}
                      />
                    </div>
                  </div>
                  {formik.touched.requestUrl && formik.errors.requestUrl ? (
                    <div className="text-red-500">{formik.errors.requestUrl}</div>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="mt-4">
                <div className="flex justify-between">
                  <label htmlFor="request-url" className="block font-medium">
                    cURL Command
                  </label>
                  <Dropdown className="dropdown" onCreate={onDropdownCreate} icon={<Icon />} placement="bottom-end">
                    <div
                      className="dropdown-item"
                      onClick={() => {
                        dropdownTippyRef.current.hide();
                        curlRequestTypeChange('http-request');
                      }}
                    >
                      HTTP
                    </div>
                    <div
                      className="dropdown-item"
                      onClick={() => {
                        dropdownTippyRef.current.hide();
                        curlRequestTypeChange('graphql-request');
                      }}
                    >
                      GraphQL
                    </div>
                  </Dropdown>
                </div>
                <textarea
                  name="curlCommand"
                  placeholder="Enter cURL request here.."
                  className="block textbox w-full mt-4 curl-command"
                  value={formik.values.curlCommand}
                  onChange={handleCurlCommandChange}
                  data-testid="curl-command"
                >
                </textarea>
                {formik.touched.curlCommand && formik.errors.curlCommand ? (
                  <div className="text-red-500">{formik.errors.curlCommand}</div>
                ) : null}
              </div>
            )}
          </form>
          {/* Outside the <form>: the picker has its own buttons and Enter handlers that must not submit it. */}
          <div className={`mt-4 new-request-location ${formik.values.requestType === 'from-curl' ? 'curl-layout' : ''}`}>
            <label className="block font-medium mb-2">Save to</label>
            <CollectionLocationPicker
              value={location}
              onChange={handleLocationChange}
              actions={(
                <>
                  <div className="flex advanced-options">
                    <Dropdown onCreate={onAdvancedDropdownCreate} icon={<AdvancedOptions />} placement="bottom-start">
                      <div
                        className="dropdown-item"
                        key="show-filesystem-name"
                        onClick={() => {
                          advancedDropdownTippyRef.current.hide();
                          toggleShowFilesystemName(!showFilesystemName);
                        }}
                      >
                        {showFilesystemName ? 'Hide Filesystem Name' : 'Show Filesystem Name'}
                      </div>
                    </Dropdown>
                  </div>
                  <Button type="button" color="secondary" variant="ghost" onClick={onClose}>
                    Cancel
                  </Button>
                  <Button type="submit" form={FORM_ID} disabled={!targetCollection} data-testid="create-new-request-button">
                    Create
                  </Button>
                </>
              )}
            />
          </div>
        </Modal>
      </StyledWrapper>
    </Portal>
  );
};

export default NewRequest;
