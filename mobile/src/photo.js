// Foto de perfil: câmera ou galeria, recorte quadrado e envio em JPEG pequeno.
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { api, uploadProfilePhoto } from './api';

async function pick(fromCamera) {
  if (fromCamera) {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Câmera bloqueada', 'Para tirar a foto, libere a câmera para o app nos Ajustes do celular. Você também pode escolher uma foto da galeria.');
      return null;
    }
  }
  const options = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 };
  const result = fromCamera ? await ImagePicker.launchCameraAsync({ ...options, cameraType: ImagePicker.CameraType.front }) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets?.length) return null;
  // Sempre JPEG de até 800 px, em base64: aceita foto HEIC do iPhone e economiza internet.
  const uri = result.assets[0].uri;
  const save = { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG, base64: true };
  let out;
  if (ImageManipulator.ImageManipulator?.manipulate) {
    const ctx = ImageManipulator.ImageManipulator.manipulate(uri);
    ctx.resize({ width: 800 });
    const image = await ctx.renderAsync();
    out = await image.saveAsync(save);
  } else out = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 800 } }], save);
  if (!out?.base64) throw new Error('Não foi possível preparar a foto. Tente outra.');
  return out.base64;
}

/** Abre as opções de foto. Devolve true se a foto mudou. */
export function choosePhoto({ hasPhoto, onStart, onDone, onError }) {
  const run = fromCamera => async () => {
    try {
      const base64 = await pick(fromCamera);
      if (!base64) return;
      onStart && onStart();
      await uploadProfilePhoto(base64);
      onDone && onDone('Foto atualizada.');
    } catch (e) {
      onError && onError(e.message || 'Não foi possível trocar a foto agora.');
    }
  };
  const remove = async () => {
    try {
      onStart && onStart();
      await api('/me/foto', { method: 'DELETE' });
      onDone && onDone('Foto removida.');
    } catch (e) {
      onError && onError(e.message || 'Não foi possível remover agora.');
    }
  };
  const buttons = [
    { text: 'Tirar foto', onPress: run(true) },
    { text: 'Escolher da galeria', onPress: run(false) },
  ];
  if (hasPhoto) buttons.push({ text: 'Remover foto', style: 'destructive', onPress: remove });
  buttons.push({ text: 'Cancelar', style: 'cancel' });
  Alert.alert('Foto de perfil', 'Use uma foto do seu rosto, de frente. Ela aparece no app e no portal.', buttons);
}
