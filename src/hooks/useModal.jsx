import React, { useCallback, useMemo, useState } from "react";
import Modal from "../ui/Modal";

export default function useModal() {
  const [modalContent, setModalContent] = useState(null);

  const onClose = useCallback(() => {
    setModalContent(null);
  }, []);

  const modal = useMemo(() => {
    if (!modalContent) return null;

    const { title, content, closeOnClickOutside } = modalContent;

    return (
      <Modal
        onClose={onClose}
        title={title}
        closeOnClickOutside={closeOnClickOutside}
      >
        {content}
      </Modal>
    );
  }, [modalContent, onClose]);

  const showModal = useCallback(
    (title, getContent, closeOnClickOutside = false) => {
      setModalContent({
        title,
        content: getContent(onClose),
        closeOnClickOutside,
      });
    },
    [onClose]
  );

  return [modal, showModal];
}