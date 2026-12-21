import { Router } from 'express';
import * as controller from '../controllers/incidentController.js';
import { validate } from '../middleware/validate.js';
import * as schema from '../validators/incidentValidators.js';

const router = Router();
const params = schema.idParams;

router.get('/', validate({ query: schema.listQuery }), controller.list);
router.post('/', validate({ body: schema.createBody }), controller.create);
router.get('/stats', controller.stats); // must come before /:id
router.get('/:id', validate({ params }), controller.get);
router.patch('/:id', validate({ params, body: schema.updateBody }), controller.update);
router.delete('/:id', validate({ params }), controller.remove);
router.post('/:id/status', validate({ params, body: schema.statusBody }), controller.changeStatus);
router.post('/:id/notes', validate({ params, body: schema.noteBody }), controller.addNote);

export default router;
