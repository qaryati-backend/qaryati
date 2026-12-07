import importlib.util
from pathlib import Path
import unittest

spec=importlib.util.spec_from_file_location('reconcile',Path(__file__).resolve().parents[1]/'scripts/reconcile_pcbs_localities.py')
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)

class ReconciliationTests(unittest.TestCase):
    def test_table_ids_are_explicit_not_an_assumed_sequence(self):
        self.assertEqual(module.TABLE_IDS['20'],700)
        self.assertEqual(module.TABLE_IDS['25'],699)
        self.assertEqual(module.TABLE_IDS['40'],707)
        self.assertEqual(len(set(module.TABLE_IDS.values())),16)

    def test_both_official_table_shapes_and_wrapped_names(self):
        self.assertEqual(module.codebook_entry(['','A long\nname','150950','صرة','.1','.2']),('150950','A long name'))
        self.assertEqual(module.codebook_entry(['Zububa','10005','زبوبا','.1','.2']),('010005','Zububa'))

    def test_ambiguous_codes_or_non_english_cells_are_not_names(self):
        self.assertIsNone(module.codebook_entry(['Rural','150950','150955']))
        self.assertIsNone(module.codebook_entry(['ملاحظات','150950','صرة']))
        self.assertIsNone(module.codebook_entry([None,'150950','صرة']))

    def test_normalization_does_not_translate_or_strip_hamza(self):
        self.assertEqual(module.arabic_name('  أَرِيـحَا\u00a0  '),'أريحا')
        self.assertEqual(module.arabic_name('بِيت  دَجَن'),'بيت دجن')

if __name__=='__main__':unittest.main()
