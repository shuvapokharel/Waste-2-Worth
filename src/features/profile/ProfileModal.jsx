import Modal from '../../components/ui/Modal'
import ProfileBody from './ProfileBody'

export default function ProfileModal({id, open, onClose}) {
  return <Modal open={open} onClose={onClose}><ProfileBody id={id}/></Modal>
}

