<?php

$specs = json_decode(base64_decode('NUNE_SPECS'), TRUE);

foreach ($specs as $spec) {
  try {
    \Drupal::service('entity.repository')->loadEntityByUuid($spec['type'], $spec['uuid'])?->delete();
    print "\nNUNE_REMOVED:" . json_encode(['uuid' => $spec['uuid']]) . "\n";
  }
  catch (\Throwable $error) {
    print "\nNUNE_ERROR:" . json_encode(['message' => $spec['name'] . ': ' . $error->getMessage()]) . "\n";
  }
}
